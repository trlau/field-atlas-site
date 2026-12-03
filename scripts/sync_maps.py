"""Add-only import of a shared Maps list. No cookies, account tokens or dependencies.

Google's entitylist feed is undocumented. Validate its complete shape/count and
fail closed on changes. Never delete existing guides or publish list notes/users.
"""
import argparse, datetime as dt, json, os, re, tempfile, urllib.parse, urllib.request, urllib.error
from pathlib import Path

LIST_ID = '1QaY0madKHbN8LulzpWb3Cr4zxbQUQ'
PREFECTURES = 'Hokkaido Aomori Iwate Miyagi Akita Yamagata Fukushima Ibaraki Tochigi Gunma Saitama Chiba Tokyo Kanagawa Niigata Toyama Ishikawa Fukui Yamanashi Nagano Gifu Shizuoka Aichi Mie Shiga Kyoto Osaka Hyogo Nara Wakayama Tottori Shimane Okayama Hiroshima Yamaguchi Tokushima Kagawa Ehime Kochi Fukuoka Saga Nagasaki Kumamoto Oita Miyazaki Kagoshima Okinawa'.split()

def atomic_write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False, encoding='utf-8') as f:
        f.write(text); temporary = f.name
    os.replace(temporary, path)

def fetch_list():
    pb=f'!1m4!1s{LIST_ID}!2e1!3m1!1e1!2e2!3e2!4i5000'
    url='https://www.google.com/maps/preview/entitylist/getlist?'+urllib.parse.urlencode({'pb':pb,'hl':'en','gl':'jp'})
    request=urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0 (compatible; FieldAtlasListSync/1.0)'})
    with urllib.request.urlopen(request, timeout=40) as response:
        raw=response.read(5_000_001)
    if len(raw)>5_000_000: raise ValueError('List response exceeds size limit')
    return parse_list(raw.decode('utf-8'))

def parse_list(raw):
    if raw.startswith(")]}'"): raw=raw.split('\n',1)[1]
    try:
        data=json.loads(raw)[0]
        if data[0][0]!=LIST_ID: raise ValueError('Unexpected source list')
        title, rows, reported=data[4], data[8], data[12]
        if not isinstance(reported,int) or reported<1 or not isinstance(rows,list) or len(rows)!=reported:
            raise ValueError('Incomplete or empty list response; keeping the previous collection')
        places=[]; seen=set()
        for row in rows:
            name=row[2]; details=row[1]; a,b=details[6]
            feature=f'0x{int(a)&((1<<64)-1):x}:0x{int(b)&((1<<64)-1):x}'
            cid=str(int(b)&((1<<64)-1)); lat,lon=details[5][2:4]
            if not isinstance(name,str) or not 0<len(name.strip())<=300 or feature in seen:
                raise ValueError('Invalid or duplicate place identity')
            if not isinstance(lat,(int,float)) or not isinstance(lon,(int,float)) or not -90<=lat<=90 or not -180<=lon<=180:
                raise ValueError('Invalid place coordinates')
            seen.add(feature)
            places.append({'googleFeatureId':feature,'googleCid':cid,'name':name.strip(),
                           'address':details[4] if isinstance(details[4],str) else '', 'lat':lat,'lon':lon})
        return title,places
    except (IndexError,TypeError,KeyError) as e:
        raise ValueError('Google list format changed; previous data is retained') from e

def make_place(row, now):
    address=row['address']; prefecture=next((p for p in PREFECTURES if re.search(r'\b'+p+r'\b',address)),None)
    town=''
    if prefecture:
        match=re.search(r',\s*([^,]+),\s*'+prefecture+r'\b',address)
        if match: town=match.group(1)
    public={key:row[key] for key in ['googleFeatureId','googleCid','name','address','lat','lon']}
    return {**public,'id':'maps_'+row['googleCid'],'country':'Japan' if prefecture else 'Unsorted',
            'prefecture':prefecture or 'Unsorted','town':town,'category':'Saved pins','guide':'imported',
            'mapsImported':True,'importedAt':now,'mapsUrl':'https://www.google.com/maps?cid='+row['googleCid'],
            'knownFor':'Saved from your Google Maps list. The detailed guide has not been researched yet.',
            'sources':[{'title':'Saved place in Google Maps','url':'https://www.google.com/maps?cid='+row['googleCid']}]}

def merge(state, rows, now):
    result=json.loads(json.dumps(state)); known=set(result['baseline'])|{p['googleFeatureId'] for p in result['places']}
    new=[make_place(row,now) for row in rows if row['googleFeatureId'] not in known]
    # Keep existing names, notes and researched guides stable when Maps names change.
    result['places'].extend(new)
    if new: result['lastChangedAt']=now
    last=dt.datetime.fromisoformat(result.get('lastVerifiedAt','1970-01-01T00:00:00+00:00').replace('Z','+00:00'))
    heartbeat=dt.datetime.fromisoformat(now.replace('Z','+00:00'))-last>=dt.timedelta(days=7)
    if new or heartbeat:
        result['lastVerifiedAt']=now; result['sourceCount']=len(rows)
    return result, bool(new or heartbeat), len(new)

def write_bundle(root, state):
    atomic_write(root/'maps-sync.json',json.dumps(state,ensure_ascii=False,indent=2)+'\n')
    public={'lastChangedAt':state.get('lastChangedAt'),'lastVerifiedAt':state.get('lastVerifiedAt'),'sourceCount':state.get('sourceCount'),'listUrl':state['listUrl']}
    script='// Generated by the add-only shared-list importer.\nwindow.MAPS_IMPORTED='+json.dumps(state['places'],ensure_ascii=False)+';\nwindow.MAPS_SYNC='+json.dumps(public,ensure_ascii=False)+';\n'
    atomic_write(root/'maps-sync.js',script)

def public_error(error):
    # Never publish exception text: HTTP errors can contain request URLs or payloads.
    if isinstance(error, urllib.error.HTTPError):
        return 'Google Maps returned HTTP '+str(error.code)+'. Previous places are preserved.'
    if isinstance(error, (urllib.error.URLError, TimeoutError, OSError)):
        return 'The Google Maps list could not be reached. Previous places are preserved.'
    return 'The list response could not be validated. Previous places are preserved.'

def run_sync(root, now, fetcher=fetch_list):
    health_path=root/'maps-health.json'
    previous=json.loads(health_path.read_text()) if health_path.exists() else {}
    state=json.loads((root/'maps-sync.json').read_text())
    health={'schemaVersion':1,'status':'error','lastAttemptAt':now,
            'lastSuccessAt':previous.get('lastSuccessAt') or state.get('lastVerifiedAt'),
            'sourceCount':previous.get('sourceCount',state.get('sourceCount')),
            'addedCount':0,'error':None}
    changed=False; count=0
    try:
        title,rows=fetcher()
        result,changed,count=merge(state,rows,now)
        if changed: write_bundle(root,result)
        health.update(status='success',lastSuccessAt=now,sourceCount=len(rows),addedCount=count)
    except Exception as error:
        health['error']=public_error(error)
    atomic_write(health_path,json.dumps(health,ensure_ascii=False,indent=2)+'\n')
    return health,changed,count

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--root',type=Path,default=Path('dist'));args=parser.parse_args()
    now=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')
    health,changed,count=run_sync(args.root,now)
    print('Import '+health['status']+': '+str(health['sourceCount'])+' source places; '+str(count)+' new.')
    if health['error']: print(health['error'])
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a') as f:
            f.write('changed='+str(changed).lower()+'\nimport_ok='+str(health['status']=='success').lower()+'\n')
    if health['status']!='success': raise SystemExit(1)
if __name__=='__main__':main()

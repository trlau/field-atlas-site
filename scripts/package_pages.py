"""Package public assets with a unified catalogue and content-versioned JS/CSS."""
from pathlib import Path
import copy, hashlib, json, re, shutil, uuid


def unified_catalog(catalog, state):
    result=copy.deepcopy(catalog)
    records={p['id']:p for p in result['places']}
    for p in state['places']:
        # Keep reviewed enrichment already present in the native-ready catalogue.
        records[p['id']]={**p,**records.get(p['id'],{})}
    result['places']=list(records.values())
    entities={k:{p['id']:p for p in v} for k,v in result.get('entities',{}).items()}
    for key in ['countries','regions','towns','categories']:entities.setdefault(key,{})
    for p in result['places']:
        parent=None
        for kind,label in [('countries',p.get('country','Unsorted')),('regions',p.get('prefecture',p.get('region','Unsorted'))),('towns',p.get('town',''))]:
            if not label:continue
            identity=kind+'/'+str(parent)+'/'+label
            entity_id={'countries':'country','regions':'region','towns':'town'}[kind]+'_'+uuid.uuid5(uuid.NAMESPACE_URL,identity).hex[:12]
            entities[kind][entity_id]={'id':entity_id,'name':label,'parentId':parent}
            p[{'countries':'countryId','regions':'regionId','towns':'townId'}[kind]]=entity_id
            parent=entity_id
        category=p.get('category','Saved pins')
        category_id='type_'+uuid.uuid5(uuid.NAMESPACE_URL,'category/'+category).hex[:12]
        entities['categories'][category_id]={'id':category_id,'name':category}
        p['categoryId']=category_id
    result['entities']={k:list(v.values()) for k,v in entities.items()}
    result['collectionUpdatedAt']=state.get('lastChangedAt')
    return result


def version_assets(html, root):
    def replace(match):
        prefix,path,suffix=match.groups()
        target=root/path.split('?',1)[0]
        if not target.is_file(): return match.group(0)
        digest=hashlib.sha256(target.read_bytes()).hexdigest()[:12]
        return prefix+path.split('?',1)[0]+'?v='+digest+suffix
    return re.sub(r'''((?:src|href)=["'])([^"'?#]+\.(?:js|css)(?:\?[^"']*)?)(["'])''',replace,html)


def package(root=Path('.'), dest=Path('_site')):
    if dest.exists():shutil.rmtree(dest)
    dest.mkdir(parents=True)
    for p in root.iterdir():
        if p.is_file() and (p.suffix in {'.html','.js','.css','.json','.webp'} or p.name=='.nojekyll'):
            shutil.copy2(p,dest/p.name)
    if (root/'photos').exists():shutil.copytree(root/'photos',dest/'photos')
    assert (dest/'index.html').exists() and (dest/'maps-sync.js').exists()
    if (dest/'catalog.json').exists():
        catalog=unified_catalog(json.loads((dest/'catalog.json').read_text()),json.loads((dest/'maps-sync.json').read_text()))
        (dest/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
    for p in dest.glob('*.html'):p.write_text(version_assets(p.read_text(),dest))

if __name__=='__main__':package()

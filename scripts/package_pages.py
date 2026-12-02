"""Package only website assets, never repository metadata, scripts or raw research."""
from pathlib import Path
import shutil,hashlib,re
root=Path('.');dest=Path('_site')
if dest.exists():shutil.rmtree(dest)
dest.mkdir()
for p in root.iterdir():
 if p.is_file() and (p.suffix in {'.html','.js','.css','.json','.webp'} or p.name=='.nojekyll'):shutil.copy2(p,dest/p.name)
shutil.copytree('photos',dest/'photos')
assert (dest/'index.html').exists() and (dest/'maps-sync.js').exists()

p=dest/"index.html"
hash=hashlib.sha256((dest/"maps-sync.js").read_bytes()).hexdigest()[:12]
p.write_text(re.sub(r"maps-sync\.js\?v=[^\"]+", "maps-sync.js?v="+hash,p.read_text()))

import os,sys
d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'src')
shell=open(os.path.join(d,'shell.html')).read(); css=open(os.path.join(d,'style.css')).read()
core=['three.min.js','factions.js','data.js','engine.js','ai.js','art.js','ships3d.js','board3d.js','net.js','codex.js','ui.js']
def make(assetfile,out):
    files=([assetfile] if assetfile and os.path.exists(os.path.join(d,assetfile)) else [])+core
    js='\n'.join(open(os.path.join(d,f)).read() for f in files).replace('</script','<\\/script')
    html=shell.replace('/*CSS*/',css).replace('/*JS*/',js)
    os.makedirs(os.path.dirname(out),exist_ok=True); open(out,'w').write(html); print(out, round(len(html)/1e6,2),'MB')
root=os.path.dirname(d)
make('assets_multi.js', os.path.join(root,'dist_multi','index.html'))
make('assets_inline.js', os.path.join(root,'dist','Aurelion - After the Sundering.html'))
make(None, os.path.join(root,'dist','index.html'))

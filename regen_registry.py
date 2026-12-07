import json,base64,os,re
OUTD='/home/claude/nt/dist_multi/art'
txt=open('/home/claude/nt/src/assets_multi.js').read()
assets=json.loads(re.search(r'NT_ASSETS=(\{.*?\});',txt).group(1)); fleet=json.loads(re.search(r'NT_FLEET=(\{.*?\});',txt).group(1))
inl={}
for k,v in assets.items():
    b=open('/home/claude/nt/dist_multi/'+v,'rb').read(); mime={'webp':'image/webp','png':'image/png','jpg':'image/jpeg'}[v.rsplit('.',1)[1]]
    inl[k]=f'data:{mime};base64,'+base64.b64encode(b).decode()
open('/home/claude/nt/src/assets_inline.js','w').write('const NT_ASSETS='+json.dumps(inl)+';\nconst NT_FLEET='+json.dumps(fleet)+';\n')
print('registry',len(inl))

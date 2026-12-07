# Builds game-ready art from the user's generated art pack.
import os, json, base64, io
from PIL import Image, ImageDraw, ImageFilter
SRC='/home/claude/artin/x/Nebula_Throne_Art'
CUT='/home/claude/artin/cut'
OUT='/home/claude/nt/dist_multi/art'
os.makedirs(OUT, exist_ok=True)
FIDS=['solari','vrex','kethari','nythal','orrin','cinder','aegis','thaliss','velkari','kaastor','iridane','grell','tzarkhet','hesperine','brontar','nhalvesh']
POR=[70,71,72,73,74,75,76,77,78,79,80,81,82,83,46,84]
EMB=[3,48,49,51,52,53,54,55,56,57,58,59,60,61,62,63]
FLAG=[4,5,6,7,19,20,21,22,23,24,25,26,27,28,29,30]
FLEET={'solari':[94,110,126,143,146],'vrex':[95,112,127,135,148],'kethari':[96,111,139,144,154],'nythal':[97,125,151],
 'orrin':[98,115,129,155,168],'cinder':[99,113,128,147,169],'aegis':[100,114,124,145,156,163,170],'thaliss':[101,130,136,149,157],
 'velkari':[102,119,137,150,158],'kaastor':[103,116,138,159,164,171],'iridane':[104,118,131,165,172],'grell':[105,120,132,166,173],
 'tzarkhet':[106,121,140,152,160],'hesperine':[107,122,133,141,161,175],'brontar':[108,117,134,162,174],'nhalvesh':[109,123,142,153,167,176]}
MAN={'herald':47,'envoy':64,'cartel':65,'foundry':66,'muster':67,'archive':68,'insight':69,'dominion':2}
UNIT={'interceptor':11,'escort':12,'cruiser':13,'carrier':14,'warden':17,'flagship':18,'troop':31,'walker':32,'shipyard':33,'bulwark':34}
BG={'bg_title':93,'bg_galaxy':45,'bg_warroom':10,'bg_action':50,'battle_1':85,'battle_2':86,'battle_3':87,'battle_4':88,'battle_5':89,'battle_6':90,'battle_7':91,'battle_8':92}
ANOM={'anom_debris':39,'anom_veil':40,'anom_collapsar':41,'anom_pulsar':42,'gate_sigma':43,'gate_tau':44}
PLANET={'planet_forge':35,'planet_verdant':36,'planet_harmonic':37,'planet_barren':38}
assets={}
def save(key, im, fmt='webp', q=78):
    ext='webp' if fmt=='webp' else ('png' if fmt=='png' else 'jpg')
    p=f'{OUT}/{key}.{ext}'
    if fmt=='webp': im.save(p,'WEBP',quality=q,method=6)
    elif fmt=='png': im.save(p,'PNG',optimize=True)
    else: im.convert('RGB').save(p,'JPEG',quality=q,optimize=True,progressive=True)
    assets[key]=f'art/{key}.{ext}'
def src(n): return Image.open(f'{SRC}/art_{n:03d}.jpg').convert('RGB')
def cut(n): return Image.open(f'{CUT}/{n:03d}.png').convert('RGBA')
def fit(im,w=None,h=None):
    im=im.copy(); im.thumbnail((w or 10000,h or 10000), Image.LANCZOS); return im
def cover(im,w,h):
    r=max(w/im.width,h/im.height); im=im.resize((round(im.width*r),round(im.height*r)),Image.LANCZOS)
    x=(im.width-w)//2; y=(im.height-h)//2; return im.crop((x,y,x+w,y+h))
def drop_stand(im):
    # remove a dark display stand under the model: cut rows near the bottom whose opaque pixels are mostly very dark
    a=im.split()[3]; px=im.load(); W,H=im.size; cutrow=H
    for y in range(H-1,int(H*0.55),-1):
        dark=tot=0
        for x in range(0,W,3):
            r,g,b,al=px[x,y]
            if al>128: tot+=1; dark+= (r+g+b)<150
        if tot==0: cutrow=y; continue
        if dark/tot>0.7: cutrow=y
        else: break
    im=im.crop((0,0,W,cutrow)); bb=im.getbbox(); return im.crop(bb) if bb else im
def sphere(n, scale=1.0, cyf=None):
    im=cut(n); W,H=im.size; r=W/2*scale; cx=W/2; cy=(cyf*H) if cyf else r
    s=int(r*2); out=Image.new('RGBA',(s,s)); out.paste(im.crop((int(cx-r),int(cy-r),int(cx+r),int(cy+r))),(0,0))
    m=Image.new('L',(s,s),0); ImageDraw.Draw(m).ellipse((1,1,s-2,s-2),fill=255); m=m.filter(ImageFilter.GaussianBlur(1))
    out.putalpha(Image.composite(out.split()[3],Image.new('L',(s,s),0),m)) ; return out.resize((256,256),Image.LANCZOS)

save('icon', fit(src(1),256,256), 'png')
for i,f in enumerate(FIDS):
    save('por_'+f, cover(src(POR[i]),360,450),'jpg',80)
    save('emb_'+f, cover(src(EMB[i]),160,160),'jpg',82)
    save('flag_'+f, fit(drop_stand(cut(FLAG[i])),420,300),'webp',80)
    for k,n in enumerate(FLEET[f]): save(f'fleet_{f}_{k}', fit(drop_stand(cut(n)),360,240),'webp',76)
for m,n in MAN.items(): save('man_'+m, cover(src(n),220,310),'jpg',80)
for u,n in UNIT.items(): save('unit_'+u, fit(drop_stand(cut(n)) if u not in('troop','shipyard','bulwark','walker') else cut(n),300,220),'webp',80)
for k,n in BG.items(): save(k, fit(src(n),1000,1000),'jpg',72)
for k,n in ANOM.items(): save(k, fit(cut(n),260,260),'webp',80)
for k,n in PLANET.items(): save(k, sphere(n,**({'scale':0.5,'cyf':None} if k=='planet_harmonic' else {})) if False else sphere(n),'webp',82)
save('planet_throne', fit(drop_stand(cut(8)),300,300),'webp',82)
fleet={f:[f'fleet_{f}_{k}' for k in range(len(FLEET[f]))] for f in FIDS}
open('/home/claude/nt/src/assets_multi.js','w').write('const NT_ASSETS='+json.dumps(assets)+';\nconst NT_FLEET='+json.dumps(fleet)+';\n')
# inline version
inl={}
for k,v in assets.items():
    b=open('/home/claude/nt/dist_multi/'+v,'rb').read(); mime={'webp':'image/webp','png':'image/png','jpg':'image/jpeg'}[v.rsplit('.',1)[1]]
    inl[k]=f'data:{mime};base64,'+base64.b64encode(b).decode()
open('/home/claude/nt/src/assets_inline.js','w').write('const NT_ASSETS='+json.dumps(inl)+';\nconst NT_FLEET='+json.dumps(fleet)+';\n')
tot=sum(os.path.getsize(f'{OUT}/{x}') for x in os.listdir(OUT))
print(len(assets),'assets', round(tot/1e6,2),'MB')

import numpy as np, json, re
from PIL import Image, ImageFilter
ART='/home/claude/nt/dist_multi/art'
def eq_from_disc(src, W=512, H=256):
    im=np.asarray(Image.open(src).convert('RGBA')).astype(np.float32); h,w=im.shape[:2]; cx,cy=w/2,h/2; R=min(w,h)/2*0.965
    u=(np.arange(W)+0.5)/W; v=(np.arange(H)+0.5)/H; lon=u*2*np.pi-np.pi; lat=np.pi/2-v*np.pi
    LON,LAT=np.meshgrid(lon,lat); x=np.cos(LAT)*np.sin(LON); y=np.sin(LAT)
    # back hemisphere mirrors the front so the texture wraps with no seam at the limb
    z=np.cos(LAT)*np.cos(LON); th=np.arccos(np.clip(np.abs(z),0,1)); rho=th/(np.pi/2)*R*0.88
    n=np.sqrt(x*x+y*y)+1e-6; px=np.clip(cx+x/n*rho,0,w-1).astype(int); py=np.clip(cy-y/n*rho,0,h-1).astype(int)
    out=im[py,px,:3]
    img=Image.fromarray(out.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)); return img
assets_txt=open('src/assets_multi.js').read()
assets=json.loads(re.search(r'NT_ASSETS=(\{.*?\});',assets_txt).group(1)); fleet=json.loads(re.search(r'NT_FLEET=(\{.*?\});',assets_txt).group(1))
for k in ['forge','verdant','harmonic','barren']:
    img=eq_from_disc(f'{ART}/planet_{k}.webp'); img.save(f'{ART}/eq_{k}.jpg',quality=82); assets['eq_'+k]=f'art/eq_{k}.jpg'
# golden throne world: colourise the verdant map into gold bands
g=np.asarray(eq_from_disc(f'{ART}/planet_harmonic.webp').convert('L')).astype(np.float32)/255
gold=np.stack([np.clip(80+g*230,0,255),np.clip(50+g*170,0,255),np.clip(10+g*60,0,255)],-1).astype(np.uint8)
Image.fromarray(gold).save(f'{ART}/eq_throne.jpg',quality=82); assets['eq_throne']='art/eq_throne.jpg'
open('src/assets_multi.js','w').write('const NT_ASSETS='+json.dumps(assets)+';\nconst NT_FLEET='+json.dumps(fleet)+';\n')
print('eq ok')

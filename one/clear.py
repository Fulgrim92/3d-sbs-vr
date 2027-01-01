"""finds the clearest satellite pictures (Sentinel-2, free) of a tile: clear.py 4/Q/DK 2022,2023 5,6,7"""
import sys,re,json,urllib.request,concurrent.futures as c
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/';t,ys,ms=sys.argv[1:4]
def get(u): return urllib.request.urlopen(u,timeout=30).read()
def ls(a): 
    try: return re.findall(r'<Prefix>(sentinel-s2-l2a-cogs/[^<]+_L2A/)</Prefix>',get(B+'?delimiter=/&prefix=sentinel-s2-l2a-cogs/%s/%s/%s/'%((t,)+a)).decode())
    except Exception as e: return []
def info(p):
    n=p.split('/')[-2]
    try: q=json.loads(get(B+p+n+'.json'))['properties']; return q.get('eo:cloud_cover',999),q.get('s2:nodata_pixel_percentage',q.get('sentinel:data_coverage',-1)),n,p
    except Exception as e: return 999,str(e)[:40],n,p
with c.ThreadPoolExecutor(8) as e:
    P=sum(e.map(ls,[(y,m) for y in ys.split(',') for m in ms.split(',')]),[]); r=sorted([x for x in e.map(info,P) if isinstance(x[1],(int,float)) and x[1]<45],key=lambda x:x[0]); print(t,len(P)); [print('  ',x[:3]) for x in r[:9]]

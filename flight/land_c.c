// helpers of the land_*.py scripts: gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC land_c.c -o land_c.so -lm
#include <math.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#define AT(a,y,x) a[(long)(y)*w+(x)]
static inline float bil(const float*a,int h,int w,float y,float x){ if(y<0)y=0; if(x<0)x=0; if(y>h-1.001f)y=h-1.001f; if(x>w-1.001f)x=w-1.001f; int i=(int)y,j=(int)x; float v=y-i,u=x-j; const float*p=a+(long)i*w+j; return (p[0]*(1-u)+p[1]*u)*(1-v)+(p[w]*(1-u)+p[w+1]*u)*v; }
// smooths heights along their contour lines (removes raster stairs of cliffs, keeps the edges); strength grows with the slope
void contour(const float*a,const float*g,int h,int w,float px,float*o){
#pragma omp parallel for schedule(dynamic,32) num_threads(3)
  for(int y=0;y<h;y++) for(int x=0;x<w;x++){ int y0=y>1?y-2:0,y1=y<h-2?y+2:h-1,x0=x>1?x-2:0,x1=x<w-2?x+2:w-1; float gx=(AT(g,y,x1)-AT(g,y,x0))/((x1-x0)*px), gy=(AT(g,y1,x)-AT(g,y0,x))/((y1-y0)*px), s=sqrtf(gx*gx+gy*gy);
    float k=(s-.55f)/.7f; if(k<=0){AT(o,y,x)=AT(a,y,x);continue;} if(k>1)k=1; float tx=-gy/s,ty=gx/s,c=0,n=0,z=AT(a,y,x),R=.9f+1.6f*k;
    for(int i=-6;i<=6;i++){ float q=i*.5f,e=expf(-.5f*q*q/(R*R)),v=bil(a,h,w,y+ty*q,x+tx*q); c+=e*v; n+=e; } AT(o,y,x)=z+(c/n-z)*k; } }
// cast shadow: 1 = lit. sd = tangent of the sun's height, (dx,dy) = direction to the sun in pixels, soft = half width of the edge in tangent units
void cast(const float*a,int h,int w,float px,float dx,float dy,float sd,float maxd,float top,float soft,float*o){ float l=sqrtf(dx*dx+dy*dy); dx/=l; dy/=l;
#pragma omp parallel for schedule(dynamic,32) num_threads(3)
  for(int y=0;y<h;y++) for(int x=0;x<w;x++){ float z=AT(a,y,x)+.15f,m=-9; for(float t=1.2f;t*px<maxd;t*=1.0f,t+=t<60?1.f:t*.017f){ float X=x+dx*t,Y=y+dy*t; if(X<0||Y<0||X>w-1||Y>h-1)break; float d=t*px; if(z+(sd-soft)*d>top)break; float v=(bil(a,h,w,Y,X)-z)/d; if(v>m)m=v; } float q=(sd-m)/(2*soft)+.5f; AT(o,y,x)=q<0?0:q>1?1:q; } }
// share of the sky that is seen (cosine weighted over the level plane), 12 directions
void svf(const float*a,int h,int w,float px,float maxd,float*o){
#pragma omp parallel for schedule(dynamic,32) num_threads(3)
  for(int y=0;y<h;y++) for(int x=0;x<w;x++){ float z=AT(a,y,x),s=0; for(int k=0;k<12;k++){ float A=k*.5235988f,dx=cosf(A),dy=sinf(A),m=0; for(float t=1.5f;t*px<maxd;t*=1.45f){ float X=x+dx*t,Y=y+dy*t; if(X<0||Y<0||X>w-1||Y>h-1)break; float v=(bil(a,h,w,Y,X)-z)/(t*px); if(v>m)m=v; } s+=1/(1+m*m); } AT(o,y,x)=s/12; } }
// local maxima with a window that grows with the height (metres): returns the count, writes pixel indices
long peaks(const float*a,int h,int w,float px,float k0,float k1,float minh,int32_t*out,long max){ long n=0; for(int y=1;y<h-1;y++) for(int x=1;x<w-1;x++){ float z=AT(a,y,x); if(z<minh)continue; float r=(k0+k1*z)/px; int R=(int)r; if(R<1)R=1; int ok=1; for(int j=-R;j<=R&&ok;j++) for(int i=-R;i<=R;i++){ if(i*i+j*j>r*r+.01f||(!i&&!j))continue; int Y=y+j,X=x+i; if(Y<0||X<0||Y>=h||X>=w)continue; float v=AT(a,Y,X); if(v>z||(v==z&&(j<0||(j==0&&i<0)))){ok=0;break;} } if(ok&&n<max)out[n++]=y*w+x; } return n; }

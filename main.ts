const f=require('fs'),C='#CIRC!',V='#VALUE!',J=JSON.stringify,E=x=>{throw x},S=(x,e='#NUM!')=>isFinite(x)?x:E(e),T=x=>x?.toPrecision?+x.toPrecision(15)+'':x===!!x?J(x).toUpperCase():x??'',K=x=>x.charCodeAt()+16*x.slice(1)
function c(s){
let a=[],p=x=>a.push(x)-1
s=s.slice(1).replaceAll('$','').replace(/("[^"]*"|([A-Z]\d+)(?::([A-Z]\d+))?|[\d.]+|TRUE|FALSE)(%?)/g,(_,x,r,t,m)=>p((t?'['+K(r)+','+K(t)+']':r?'g('+K(r)+')':x[0]=='"'?x:x.toLowerCase())+(m?'/100':'')))
function e(s){
for(let r of [/[<>=]+/g,/&/g,/(?<=\d)[+-]/g,/[*/]/g,/\^/g]){
let m=[...s.matchAll(r)].pop()
if(m)return 'B('+e(s.slice(0,m.index))+','+e(s.slice(m.index+m[0].length))+','+J(m[0])+')'
}
return s[0]=='-'?'-'+a[s.slice(1)]:a[s]
}
while(s.includes('('))s=s.replace(/([A-Z]*)\(([^()]*)\)/g,(_,n,x)=>{
let a=x.split(',').map(e),j='JHn5cby]-TM,lrgw:'.indexOf(String.fromCharCode(parseInt(n,36)%89+34))
return p(!n?a[0]:j==0?'('+a[0]+'==1?'+a[1]+':'+a[2]+')':j<0?'E("#NAME?")':'F('+j+','+a+')')
})
return e(s)
}
function B(a,b,o){
if(o=='&')return T(a)+T(b)
if(/[<>=]/.test(o))return b?.toLowerCase?o=='<'||(a.toLowerCase()==b.toLowerCase())==(o=='='):eval('+a'+(o=='='?'==':o=='<>'?'!=':o)+'b')
a=a?.at?.(-1)=='%'?a.slice(0,-1)/100:+a
return S(o=='^'?a||b?a**b:NaN:eval('a'+o+'b'),isNaN(a)?V:o=='/'?'#DIV/0!':undefined)
}
function* Q([a,b]){
for(let i=a;i<=b;i+=16)for(let j=i;j<=i+(b-a&15);)yield j++
}
for(let id of f.readdirSync('/input')){
let p='/input/'+id+'/workbook.txt',v={},r=[],o=''
if(!f.existsSync(p))continue
for(let [,i,s] of f.readFileSync(p,'utf8').matchAll(/(\w+)\t(.*)/g))v[K(i)]=s[0]=='='?(r.push(i),s.endsWith(':'+i+')')?C:s):s[0]=="'"?s.slice(1):s=='TRUE'||s!='FALSE'&&(+s||s)
function g(i,k){
let x=v[i]
if(x?.[0]=='=')try{v[i]=C;x=v[i]=eval(c(x))??0}catch(y){x=v[i]=y}
return x?.[0]=='#'?k?x:E(x):k==2?x===!!x?T(x):J(x):x??null
}
function F(j,...x){
let [a,b,c,d]=x
if(j==1)return S(a<1900?NaN:Date.UTC(a,b-1,c)/864e5+25569)
if(j<8){
if(j<5)return +new Date((a-25569)*864e5).toJSON().split(/\D/)[j-2]
a=T(a)
return j==5?a.length:j==6?a.slice(0,b):a.slice(-(b??1))
}
if(j<11){
let i=j==8,[l,h]=i?a:b,w=h-l,k=(c||1)-1,r=i?b-1:w>>4
if(k>(w&15)||r>w>>4)throw '#REF!'
if(!i)for(;r>=0;r--){
let z=v[81+16*r]
if(c==0||d===false?z===a:z<=a)break
}
return r<0?E(i?V:'#N/A'):j==9?r+1:g(l+16*r+k)
}
let z=x.flatMap(y=>y?.pop?[...Q(y)].map(i=>g(i,j==15)).filter(t=>j==16||typeof t=='number'):[j==16?y:+y])
return j==16?z.map(T).join(''):j==15?z.filter(isFinite).length:j>12?Math[j==13?'min':'max'](...z):S(z.reduce((a,b)=>a+b,0)/(j==12?z.length:1))
}
for(let i of r)o+=i+'\t'+g(K(i),2)+'\n'
p='/output/'+id
f.mkdirSync(p,{recursive:true})
f.writeFileSync(p+'/values.txt',o)
}

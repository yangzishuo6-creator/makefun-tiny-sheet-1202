const F=require('fs'),O='= <> < > <= >= & + - * / ^ % IF DATE YEAR MONTH DAY LEN LEFT RIGHT INDEX MATCH VLOOKUP SUM AVERAGE MIN MAX COUNT CONCAT'.split(' '),V='#VALUE!',C='#CIRC!',J=/^[A-Z]\d/,H=String.fromCharCode,A=s=>s=='TRUE'||s!='FALSE'&&(isNaN(s)?s:+s),T=x=>x===!!x?(''+x).toUpperCase():x?.toPrecision?''+ +x.toPrecision(15):x??'',E=x=>{throw x},S=(x,d)=>isFinite(x)?x:E(d?'#DIV/0!':'#NUM!')
function P(s){
let t=s.replaceAll('$','').match(/"[^"]*"|[A-Z][A-Z\d:]*|[\d.]+|[<>][=>]?|\S/g),i=1
function p(m=1){
let x=t[i++],l,j
if(x=='(')x=p(),i++
else if(x=='-')x=[8,'0',p(7)]
else if(t[i]=='('){
let a=[O.indexOf(x)]
while(t[i++]!=')')a.push(p())
x=a
}
while((l=+'1111112334456'[j=O.indexOf(t[i])])>=m){
i++;x=l==6?[10,x,'100']:[j,x,p(l+1)]
}
return x
}
return p()
}
function* Q(s){
let [a,b=a]=s.split(':')
for(let r=+a.slice(1);r<=b.slice(1);r++)for(let c=a.charCodeAt();c<=b.charCodeAt();)yield H(c++)+r
}
for(let h of F.readdirSync('/input')){
let f=[],v={},o='',p='/input/'+h+'/workbook.txt'
if(!F.existsSync(p))continue
for(let [,r,s] of F.readFileSync(p,'utf8').matchAll(/(\w+)\t(.*)/g)){
v[r]=s[0]=='='?(f.push(r),s.endsWith(':'+r+')')?C:s):s[0]=="'"?s.slice(1):A(s)
}
function g(i,b){
let x=v[i]
if(x?.[0]=='=')try{v[i]=C;x=v[i]=e(P(x))??0}catch(y){x=v[i]=y}
return x?.[0]=='#'?b?x:E(x):b==2?x===!!x?T(x):JSON.stringify(x):x??null
}
function e(x){
if(!x.pop)return x[0]=='"'?x.slice(1,-1):J.test(x)?g(x):A(x)
let [j,a,b,c,d]=x
if(j<0)throw '#NAME?'
let y=j<24&&e(a)
if(j<13){
let z=e(b)
if(j==6)return T(y)+T(z)
if(j<6){
if(z?.toLowerCase){
if(!y.toLowerCase)return true
y=y.toLowerCase();z=z.toLowerCase()
}
return !!('251436'[j]&(y<z?1:y>z?4:2))
}
if(isNaN(y=y?.at?.(-1)=='%'?y.slice(0,-1)/100:+y))throw V
return S(j==11&&!y&&!z?NaN:eval('y'+(j==11?'**':O[j])+'z'),j==10)
}
if(j==13)return e(y==1?b:c)
if(j==14)return S(y<1900?NaN:Date.UTC(y,b-1,c)/864e5+25569)
if(j<18)return +new Date((y-25569)*864e5).toJSON().split(/\D/)[j-15]
if(j<21){
y=T(y)
return j==18?y.length:j==19?y.slice(0,b):y.slice(-(b??1))
}
if(j<24){
let ix=j==21,[l,h]=(ix?a:b).split(':'),r=ix?e(b):0,k=l.charCodeAt()+(+c||1)-1
if(k>h.charCodeAt()||r>h.slice(1))throw '#REF!'
if(!ix)for(r=+h.slice(1);r;r--){
let z=g('A'+r)
if(c==0||d<'T'?z===y:z<=y)break
}
return r?j==22?r:g(H(k)+r):E(ix?V:'#N/A')
}
let z=[]
for(let a of x.slice(1)){
let r=J.test(a)
for(let i of r?Q(a):[a]){
let y=r?g(i,j==28):e(i)
if(j==29)z.push(T(y))
else if(r?typeof y=='number':!isNaN(y))z.push(+y)
}
}
return j==29?z.join(''):j==28?z.length:j>25?Math[j==26?'min':'max'](...z):S(z.reduce((a,b)=>a+b,0)/(j==25?z.length:1))
}
for(let i of f)o+=i+'\t'+g(i,2)+'\n'
p='/output/'+h
F.mkdirSync(p,{recursive:true})
F.writeFileSync(p+'/values.txt',o)
}

// Gezeichnete Figuren zu den Übungen. Jede Figur besteht aus wenigen Haltungen, dazwischen wird die Bewegung berechnet.
// Winkel im Uhrzeigersinn: 0 oben, 90 rechts, 180 unten. Seitenansicht blickt nach rechts, Boden bei y=178.
// Gliedmaßen: [oben,unten] Winkel, [dx,dy,Knick] Abstand vom Ansatz, [hx,hy,ex,ey] am Rumpf, {x,y} fester Punkt
const FIGUR=(()=>{
  const R=Math.PI/180,LEN={to:48,ua:28,fa:27,th:42,sk:41},f=n=>+n.toFixed(1),C=x=>`var(--${x})`;
  const V=(p,l,w)=>[p[0]+l*Math.sin(w*R),p[1]-l*Math.cos(w*R)],mid=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const dir=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])/R,rel=(s,x,y,t)=>V(V(s,x,t+90),y,t+180);
  const isArr=Array.isArray,kind=v=>isArr(v)?v.length:'o';
  const mix=(a,b,u)=>a===b||b===undefined?a:a===undefined?b:typeof a==='number'?a+(b-a)*u:isArr(a)?a.map((x,i)=>mix(x,b[i],u)):typeof a==='object'?Object.fromEntries(Object.keys(a).map(k=>[k,mix(a[k],b[k],u)])):u<.5?a:b;
  const MIXED=['a','a2','l','l2'];
  // Winkel drehen auf dem kurzen Weg; m: Gelenke geradlinig führen (Hand kreuzt den Körper)
  function blend(A,B,u,fr){const q={},near=(w,a)=>w+360*Math.round((a-w)/360);new Set([...Object.keys(A),...Object.keys(B)]).forEach(k=>{
    let a=A[k],b=B[k];if(!MIXED.includes(k)||!a||!b)return q[k]=mix(a,b,u);
    if(kind(a)!==kind(b)||a.m)return q[k]={A:a,B:b,u};
    if(fr&&(kind(b)===2||kind(b)===4))b=b.map((w,i)=>i<2?near(w,a[i]):w);
    else if(kind(b)===2)b=[b[0],near(b[1]-b[0],a[1]-a[0])+b[0]]; // Ellenbogen und Knie beugen auf dem kurzen Weg
    q[k]=mix(a,b,u)});return q}
  function ik(a,b,l1,l2,s){const d=Math.max(Math.abs(l1-l2)+.1,Math.min(l1+l2-.05,Math.hypot(b[0]-a[0],b[1]-a[1]))),w=dir(a,b),c=Math.acos((l1*l1+d*d-l2*l2)/(2*l1*d))/R,m=V(a,l1,w+s*c);return[m,V(a,d,w)]}
  function limb(v,p,t,l1,l2,s){
    if(v.A){const x=limb(v.A,p,t,l1,l2,s),y=limb(v.B,p,t,l1,l2,s);return[mid(x[0],y[0],v.u),mid(x[1],y[1],v.u)]}
    if(!isArr(v))return ik(p,[v.x,v.y],l1,l2,Math.sign(v.s)||s);
    if(v.length===3)return ik(p,[p[0]+v[0],p[1]+v[1]],l1,l2,Math.sign(v[2])||s);
    if(v.length===4)return[rel(p,v[2],v[3],t),rel(p,v[0],v[1],t)];
    const k=V(p,l1,v[0]);return[k,V(k,l2,v[1])];
  }
  const sole=(a,w)=>V(V(a,20,w),8,w+90);
  // Haltung → Gelenkpunkte der Seitenansicht
  function side(q){
    const t=q.t||0,leg=(v,h)=>limb(v,h,t,LEN.th,LEN.sk,-1),arm=(v,s)=>limb(v,s,t,LEN.ua,LEN.fa,1);
    let h=[q.x,q.y],o=q.o||'h';
    if(o!=='h'){
      const s=V([0,0],LEN.to,t),L=o==='w'||o==='s'?null:leg(q.l,[0,0]),F=q.f===undefined?(L?dir(L[0],L[1])-90:0):q.f;
      const p=o==='s'?s:o==='w'?arm(q.a,s)[1]:o==='k'?L[0]:o==='a'?L[1]:sole(L[1],F);
      h=[q.x-p[0],q.y-p[1]];
    }
    const s=V(h,LEN.to,t),L=leg(q.l,h),L2=leg(q.l2||q.l,h),A=arm(q.a,s),A2=arm(q.a2||q.a,s);
    const ft=(L,w)=>w!==undefined?w:Math.abs(L[1][1]-169)<3?90:dir(L[0],L[1])-90;
    const hd=q.h!==undefined?q.h:t*(.4+.5*Math.max(0,Math.min(1,(Math.abs(t)-30)/60)));
    return{g:q.hb===undefined?A[1]:V(A[1],9,q.hb),hb:q.hb,t,h,s,k:L[0],a:L[1],k2:L2[0],a2:L2[1],e:A[0],w:A[1],e2:A2[0],w2:A2[1],f:ft(L,q.f),f2:ft(L2,q.f2!==undefined?q.f2:q.l2?undefined:q.f),hd,n:rel(s,3,-9,hd),c:rel(s,7+(q.cx||0),-22+(q.cy||0),hd)};
  }
  // Haltung → Gelenkpunkte der Vorderansicht; 1 = rechts im Bild, 2 = links (gespiegelt)
  function front(q){
    const t=q.t||0,x=q.x===undefined?100:q.x,ts=q.ts||1,one=(v,p,m,l1,l2,s)=>{
      if(v.A){const a=one(v.A,p,m,l1,l2,s),b=one(v.B,p,m,l1,l2,s);return[mid(a[0],b[0],v.u),mid(a[1],b[1],v.u)]}
      if(!isArr(v))return ik(p,[v.x,v.y],l1,l2,(Math.sign(v.s)||s)*m);
      if(v.length===3)return ik(p,[p[0]+v[0]*m,p[1]+v[1]],l1,l2,(Math.sign(v[2])||s)*m);
      const k=V(p,l1*(v[2]===undefined?1:v[2]),v[0]*m);return[k,V(k,l2*(v[3]===undefined?1:v[3]),v[1]*m)]};
    const flip=v=>isArr(v)||v.A?v:{x:2*x-v.x,y:v.y,s:v.s};
    const body=y=>{const h=[x,y],s=V(h,LEN.to*ts,t),lt=q.sh===undefined?t:q.sh,up=V(s,q.sy||0,t),s1=V(up,17,lt+90),s2=V(up,17,lt-90),h1=V(h,8,90+t/3),h2=V(h,8,t/3-90),
      L=one(q.l,h1,1,LEN.th,LEN.sk,-1),L2=one(q.l2||flip(q.l),h2,-1,LEN.th,LEN.sk,-1),A=one(q.a,s1,1,LEN.ua,LEN.fa,1),A2=one(q.a2||flip(q.a),s2,-1,LEN.ua,LEN.fa,1),hd=q.h===undefined?t*.8:q.h,cs=q.cs===undefined?1:q.cs;
      return{up:q.up||0,t,h,s,s1,s2,h1,h2,k:L[0],a:L[1],k2:L2[0],a2:L2[1],e:A[0],w:A[1],e2:A2[0],w2:A2[1],hd,n:V(s,8*cs,hd),c:V(s,23*cs,hd),ts}};
    if(q.y!==undefined)return body(q.y);
    const b=body(0);return body(169-(q.up||0)-Math.max(b.a[1],b.a2[1]));
  }
  // Ein Körperteil: zwei Kreise verschiedener Dicke, glatt verbunden
  function cap(a,r,b,s,c){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<=Math.abs(r-s)+.1)return dot(r>s?a:b,Math.max(r,s),c);
    const t=Math.atan2(b[1]-a[1],b[0]-a[0]),k=Math.acos((r-s)/d),p=(c,r,w)=>f(c[0]+r*Math.cos(w))+' '+f(c[1]+r*Math.sin(w));
    return`<path fill="${c}" d="M${p(a,r,t+k)}A${r} ${r} 0 ${r>s?1:0} 1 ${p(a,r,t-k)}L${p(b,s,t-k)}A${s} ${s} 0 ${r>s?0:1} 1 ${p(b,s,t+k)}Z"/>`}
  const dot=(p,r,c,x='')=>`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="${c}"${x}/>`;
  const line=(a,b,w,c,x='')=>`<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"${x}/>`;
  const turn=(p,w,s)=>`<g transform="translate(${f(p[0])} ${f(p[1])}) rotate(${f(w)})">${s}</g>`;
  const box=(x,y,w,h,r,c,e='')=>`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${c}"${e}/>`;
  const shoe=(a,w,c)=>turn(a,w-90,`<path fill="${c}" d="M-9 9q-1-12 8-13q7 0 11 5l11 3q5 1 5 5z"/>`);
  // Streifen auf einem Glied: o = Abstand von der Achse zur Vorderseite
  const strip=(a,b,o,r1,r2,c,u=.18,v=.85)=>{const w=dir(a,b)-90;return cap(V(mid(a,b,u),o,w),r1,V(mid(a,b,v),o*.6,w),r2,c)};
  const PL=(p,r)=>dot(p,r,C('e2'),` stroke="${C('e1')}" stroke-width="3"`)+`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r*.62)}" fill="none" stroke="${C('e1')}" stroke-width="1.4"/>`;
  const DB=(p,w,s=1)=>turn(p,w,box(-11*s,-1.8,22*s,3.6,1.5,C('e1'))+[-11,-7.5,4,7.5].map((x,i)=>box(x*s-(i%3?0:.5),(i%3?-6.5:-5)*s,4*s,(i%3?13:10)*s,1.3,C('e1'))).join(''));
  const KB=(p,w)=>turn(p,w,`<path d="M-5 10Q-7-2 0-2T5 10" fill="none" stroke="${C('e1')}" stroke-width="3.4"/>`+dot([0,14],8.5,C('e1'))+dot([0,14],4,C('e2')));
  // Gerät in der Hand, Seitenansicht: erst der Teil hinter dem Körper, dann der davor
  function tool(w,p,g,j,k){
    if(w==='bb'||w==='bs')return k?dot(p,5,C('ink'))+dot(p,2,C('e2')):PL(p,w==='bb'?19:12);
    if(w==='pl')return k?'':PL(p,13);
    if(!k)return'';
    if(w==='stein')return dot(V(p,13,g),17,C('e1'))+dot(V(p,9,g-30),4,C('e2'));
    if(w==='fass')return turn(V(p,9,g),0,box(-14,-19,28,38,5,C('e1'))+line([-14,-9],[14,-9],2,C('e2'))+line([-14,9],[14,9],2,C('e2')));
    if(w==='sack')return turn(V(p,8,g),g,box(-20,-10,40,20,9,C('e1')));
    if(w==='reifen'){const q=[190,174],d=dir(q,p);return line(V(q,8,d),V(p,2,d),17,C('e1'))+line(V(q,8,d),V(p,2,d),3,C('e2'))}
    if(w==='st')return dot(p,4.4,C('ink'));
    if(w==='db')return DB(p,g+90);
    if(w==='dv')return DB(p,g);
    if(w==='kb')return KB(p,0);
    if(w==='ku')return KB(p,g+180);
    if(w==='mb')return dot(V(p,5,g),10,C('e1'))+`<circle cx="${f(V(p,5,g)[0])}" cy="${f(V(p,5,g)[1])}" r="5.5" fill="none" stroke="${C('e2')}" stroke-width="1.5"/>`;
    if(w==='hammer'){const q=V(p,40,g);return line(p,q,4,C('e1'))+turn(q,g,box(-12,-7,24,14,2,C('e1')))}
    if(w==='ro')return line(p,V(p,10,g),4,C('ink'));
    return'';
  }
  // Umgebung
  function scene(x,j,top){
    const [k,a,b,c,d,e]=x,P=j[a];
    switch(k){
      case'bench':return box(a,c,b-a,8,4,C('e1'))+line([a+8,c+8],[a+8,177],4,C('e2'))+line([b-8,c+8],[b-8,177],4,C('e2'));
      case'pad':return line([a,b],[c,d],e||8,C('e1'));
      case'line':return line([a,b],[c,d],e||4,C('e2'));
      case'thin':return line([a,b],[c,d],e||2,C('mut'));
      case'box':return box(a,b,c,d,3,C('e2'),` stroke="${C('e1')}" stroke-width="2"`);
      case'wall':return box(a,-4,7,182,2,C('e2'));
      case'ball':return dot([a,b],c,C('e2'),` stroke="${C('e1')}" stroke-width="2.5"`);
      case'roll':return dot([a,b],c||9,C('e1'))+dot([a,b],(c||9)*.4,C('e2'));
      case'bar':return line([a,b],[a,c||177],3,C('e2'),' opacity=".55"')+dot([a,b],4.4,C('ink'));
      case'on':return dot([P[0]+b,P[1]+c],d||6,C('e1'));
      case'lev':return line([a,b],[j[c][0]+d,j[c][1]+e],4,C('e2'))+dot([a,b],5,C('e1'));
      case'plate':return turn(j.a,j.f-90,box(-14,9.5,38,5,2,C('e1')));
      case'hang':return line(P,[P[0]+b,P[1]+c],2,C('mut'))+PL([P[0]+b,P[1]+c+8],11);
      case'cord':return line(P,[b,c],2,C('mut'));
      case'rubber':return line(P,isArr(b)?b:j[b],3,C('warn'));
      case'go':{const p=[P[0]+c,P[1]+d],q=V(p,20,b);return line(p,q,3,C('mut'))+`<path d="M${f(V(q,5,b)[0])} ${f(V(q,5,b)[1])}L${f(V(q,5,b+120)[0])} ${f(V(q,5,b+120)[1])}L${f(V(q,5,b-120)[0])} ${f(V(q,5,b-120)[1])}Z" fill="${C('mut')}"/>`}
      case'water':return`<path d="M${a} ${b}q8-6 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0" fill="none" stroke="${C('e1')}" stroke-width="2.5" stroke-linecap="round"/>`;
      case'wheel':return`<circle cx="${a}" cy="${b}" r="${c}" fill="none" stroke="${C('e1')}" stroke-width="${d||4}"/>`;
      case'disc':return PL(isArr(P)?[P[0]+b,P[1]+c]:[a,b],isArr(P)?d:c);
      case'cone':return`<path d="M${a-7} 178L${a-1.5} ${178-(b||18)}h3L${a+7} 178z" fill="${C('e1')}"/>`;
      case'sled':return line([P[0]+b,P[1]+c],[P[0]+b+(d||0),172],2,C('mut'))+box(P[0]+b+(d||0)-(d<0?34:0),164,34,8,2,C('e1'))+box(P[0]+b+(d||0)-(d<0?25:-9),150,16,14,2,C('e2'));
      case'rail':return line([a,-2],[a,177],3,C('e2'));
      case'slope':return`<path d="M${a} ${b}L${c} ${d}L${c} 190L${a} 190Z" fill="${C('e2')}"/>`;
      case'seil':{const u=Math.min(1,j.up/10);return`<path d="M${f(j.w[0])} ${f(j.w[1])}Q100 ${f(-110+450*u)} ${f(j.w2[0])} ${f(j.w2[1])}" fill="none" stroke="${C('warn')}" stroke-width="3"/>`}
      case'fball':return dot([j.a[0]+a,j.a[1]+b],c,C('e2'),` stroke="${C('e1')}" stroke-width="2.5"`);
      case'load':return line(j[a],[j[a][0]+b,j[a][1]+c],0,C('e1'))+box(j[a][0]+b-d/2,j[a][1]+c-e/2,d,e,5,C('e1'));
    }
    return'';
  }
  const M={Brust:'chest',Bauch:'abs',Schultern:'delt',Bizeps:'bi',Trizeps:'tri',Unterarme:'fore',Latissimus:'lat','Oberer Rücken':'mback','Unterer Rücken':'lback',Trapez:'trap',Nacken:'neck',Quadrizeps:'quad','Beinrückseite':'ham','Gesäß':'glu',Waden:'calf',Adduktoren:'add',Abduktoren:'abd'};
  function legSide(h,k,a,w,c){const ca=rel(mid(k,a,.36),0,0,0),b=V(ca,1.6,dir(k,a)+90);return shoe(a,w,c)+cap(k,7.4,b,6.8,c)+cap(b,6.8,a,4.7,c)+cap(h,12,k,7.8,c)}
  function drawSide(j,F,m){
    const c1=C('f1'),c2=C('f2'),c3=C('f3'),x=C('ac'),sc=F.sc||[],{t,h,s,k,a,e,w}=j,off=p=>[p[0]+4,p[1]-1],T=(u,o)=>V(mid(h,s,u),o,t+90);
    const g=dir(e,w),far=F.w2===undefined?F.w:F.w2,two=F.p.some(q=>q.a2);
    let o=sc.filter(i=>!i.front).map(i=>scene(i,j)).join('');
    o+=`<g transform="translate(5 -1)">`+legSide(h,j.k2,j.a2,j.f2,c2)+`</g>`;
    o+=cap(off(s),6,off(j.e2),5,c2)+cap(off(j.e2),4.8,off(j.w2),3.6,c2);
    if(two&&far&&far!=='bb'&&far!=='bs')o+=tool(far,off(j.w2),dir(j.e2,j.w2),j,1);
    const at=F.wp?rel(j[F.wp[0]],F.wp[1],F.wp[2],F.wp[0]==='k'||F.wp[0]==='a'?0:t):j.g;
    if(F.w)o+=tool(F.w,at,g,j,0);
    o+=cap(s,5.5,j.n,5,m==='neck'?x:c3)+turn(j.c,j.hd,`<ellipse rx="9.4" ry="11.2" fill="${c1}"/>`+dot([9.2,1.5],1.9,c1));
    o+=cap(h,11.5,T(.34,1),9.5,c1)+cap(T(.34,1),9.5,T(.76,2),13,c1)+cap(T(.76,2),13,s,8.5,c1);
    if(m==='abs')o+=cap(T(.2,6),5,T(.55,7.5),5,x);
    if(m==='chest')o+=cap(T(.72,8.5),6,T(.9,6),5.5,x);
    if(m==='lat')o+=cap(T(.42,-4),4.5,T(.78,-5),6.5,x);
    if(m==='mback')o+=cap(T(.66,-6),5,T(.92,-4),5,x);
    if(m==='lback')o+=cap(T(.1,-6),4.5,T(.45,-5),4.5,x);
    if(m==='trap')o+=cap(T(.82,-5),4.5,rel(s,-1,-6,j.hd),4.5,x);
    o+=legSide(h,k,a,j.f,c1);
    if(m==='quad')o+=strip(h,k,4.2,6.4,4.6,x);
    if(m==='ham')o+=strip(h,k,-4.2,6,4.4,x);
    if(m==='add')o+=strip(h,k,0,5,3.6,x,.1,.75);
    if(m==='glu')o+=dot(V(V(h,4,t-90),3,t+180),8,x);
    if(m==='abd')o+=dot(V(h,2,t),7,x);
    if(m==='calf')o+=strip(k,a,-3.4,5,3,x,.1,.62);
    if(F.w&&F.wp)o+=tool(F.w,at,g,j,1);
    if(F.band)o+=line(w,isArr(F.band)?F.band:j[F.band],3,C('warn'));
    o+=cap(s,6.6,e,5.2,c3)+cap(e,5,w,3.8,c3)+dot(w,4.2,c3);
    if(m==='delt')o+=cap(s,6.6,mid(s,e,.3),5.4,x);
    if(m==='bi')o+=strip(s,e,2.2,4.4,3.6,x,.28,.92);
    if(m==='tri')o+=strip(s,e,-2.4,4.4,3.4,x,.25,.9);
    if(m==='fore')o+=strip(e,w,0,4,3,x,.12,.72);
    if(j.hb!==undefined)o+=cap(w,4,j.g,3.6,c3);
    if(F.w&&!F.wp)o+=tool(F.w,j.g,j.hb===undefined?g:j.hb,j,1);
    sc.forEach(i=>{if(i[0]==='bar')o+=dot([i[1],i[2]],5,C('ink'))+dot([i[1],i[2]],2,C('e1'))}); // Stange vor der Hand
    return o+sc.filter(i=>i.front).map(i=>scene(i,j,1)).join('');
  }
  function drawFront(j,F,m){
    const c1=C('f1'),c2=C('f2'),c3=C('f3'),x=C('ac'),sc=F.sc||[],{t,h,s,s1,s2,h1,h2}=j,T=(u,o)=>V(mid(h,s,u),o,t+90),L=[[h1,j.k,j.a,1],[h2,j.k2,j.a2,-1]],A=[[s1,j.e,j.w,1],[s2,j.e2,j.w2,-1]];
    let o=sc.filter(i=>!i.front).map(i=>scene(i,j)).join('');
    const bar=(r)=>{const a=j.w2,b=j.w,w=dir(a,b),n=F.bl===undefined?30:F.bl,p=V(b,n,w),q=V(a,n,w+180);return line(q,p,3.4,C('ink'))+(r?[p,q].map((z,i)=>turn(z,w-90,box(-3.5,-r,7,2*r,2.5,C('e1'))+box(i?3.5:-7.5,-r*.7,4,r*1.4,2,C('e2')))).join(''):'')};
    L.forEach(([a,b,c,d])=>{const sh=F.top?'':turn(c,-d*14,`<path d="M-6 8q-1-12 6-12t6 12q0 3-6 3t-6-3z" fill="${c1}"/>`);
      o+=sh+(F.top?cap(c,5,V(c,7,dir(b,c)),3.5,c1):'')+cap(b,7.2,mid(b,c,.35),6.8,c1)+cap(mid(b,c,.35),6.8,c,4.6,c1)+cap(a,10.5,b,7.5,c1);
      if(m==='quad'||m==='ham')o+=cap(mid(a,b,.2),5.8,mid(a,b,.84),4.2,x);
      if(m==='calf')o+=cap(mid(b,c,.14),4.8,mid(b,c,.55),3.2,x);
      if(m==='add')o+=cap(V(mid(a,b,.1),3.5,dir(a,b)+90*d),4.5,V(mid(a,b,.72),2.5,dir(a,b)+90*d),3,x);
      if(m==='abd')o+=cap(V(a,6,t+90*d),5,V(mid(a,b,.3),5,dir(a,b)-90*d),4,x)});
    o+=cap(s,6,j.n,5.5,m==='neck'?x:c3);
    const pt=p=>f(p[0])+' '+f(p[1]);
    o+=`<path d="M${pt(V(s1,2,t+180))}L${pt(T(.35,9.5))}L${pt(T(0,10))}L${pt(T(0,-10))}L${pt(T(.35,-9.5))}L${pt(V(s2,2,t+180))}Z" fill="${c1}" stroke="${c1}" stroke-width="11" stroke-linejoin="round"/>`;
    if(m==='abs')o+=cap(T(.12,0),6,T(.52,0),7.5,x);
    if(m==='chest')o+=[1,-1].map(d=>cap(T(.8,4.5*d),6,T(.84,11*d),5.5,x)).join('');
    if(m==='lat')o+=[1,-1].map(d=>cap(T(.38,6*d),3.5,T(.76,12*d),6,x)).join('');
    if(m==='mback')o+=cap(T(.6,0),6.5,T(.86,0),8.5,x);
    if(m==='lback')o+=cap(T(.06,0),6,T(.4,0),5.5,x);
    if(m==='trap')o+=cap(T(.78,0),5,T(.98,0),9,x);
    if(m==='glu')o+=[1,-1].map(d=>dot(V(V(h,6.5*d,t+90),3,t+180),7.5,x)).join('');
    const head=turn(j.c,j.hd,`<ellipse rx="9" ry="11.4" fill="${c1}"/>`);
    if(!F.hf)o+=head;
    if(F.w==='bb'||F.w==='bs'||F.w==='st')o+=bar(F.w==='bb'?19:F.w==='bs'?11:0);
    A.forEach(([a,b,c,d],i)=>{const g=dir(b,c);
      o+=cap(a,6.8,b,5.2,c3)+cap(b,5,c,3.8,c3)+dot(c,4.3,c3);
      if(m==='delt')o+=cap(a,6.8,mid(a,b,.32),5.5,x);
      if(m==='bi'||m==='tri')o+=cap(mid(a,b,.28),4.5,mid(a,b,.9),3.8,x);
      if(m==='fore')o+=cap(mid(b,c,.12),4,mid(b,c,.7),3,x);
      const w=i&&F.w2!==undefined?F.w2:F.w;
      if(w==='db')o+=DB(c,g+90);else if(w==='dv')o+=DB(c,g);else if(w==='kb')o+=KB(c,0);else if(w==='ku')o+=KB(c,g+180);else if(w==='pd')o+=PL(V(c,8,g),11);
      if(F.band&&(!i||F.band2!==0))o+=line(c,i?[200-F.band[0],F.band[1]]:F.band,3,C('warn'))});
    if(F.hf)o+=head;
    const z=mid(j.w,j.w2,.5);
    if(F.w==='mb')o+=dot(z,10,C('e1'))+`<circle cx="${f(z[0])}" cy="${f(z[1])}" r="5.5" fill="none" stroke="${C('e2')}" stroke-width="1.5"/>`;
    if(F.w==='pl')o+=PL(z,13);
    if(F.w==='k1')o+=KB(z,0);
    if(F.w==='rb')o+=line(j.w,j.w2,3,C('warn'));
    return o+sc.filter(i=>i.front).map(i=>scene(i,j,1)).join('');
  }
  // Kabelzug: Seil von der Hand (oder dem Fuß) zur Rolle samt Säule
  function cable(F,j){if(!F.c)return'';const one=(p,c)=>(F.nt?'':line([c[0],Math.min(c[1]-8,20)],[c[0],177],5,C('e2')))+line(p,c,1.8,C('mut'))+dot(c,5.5,C('e1'))+dot(c,2,C('e2'));
    const p=F.cp?j[F.cp]:F.v==='f'&&F.cm?mid(j.w,j.w2,.5):j.w;return one(p,F.c)+(F.c2?one(F.cp?j[F.cp+'2']:j.w2,F.c2):'')}
  const joints=(F,q)=>F.v==='f'?front(q):side(q);
  // Haltungen vollständig machen, damit sich beim Überblenden nichts sprunghaft ändert
  const NP=new WeakMap();
  function poses(F){
    if(NP.has(F))return NP.get(F);const fr=F.v==='f',P=F.p,one=new Set(P.map(q=>q.o||'h')).size<2,ys=P.every(q=>q.y===undefined),rot=P.some(q=>q.rot);
    const r=P.map(q=>{const j=joints(F,q),n={...q,t:q.t||0,h:j.hd};
      if(rot)n.rot=q.rot||0;
      if(fr){n.x=q.x===undefined?100:q.x;const flip=v=>isArr(v)?v:{x:2*n.x-v.x,y:v.y,s:v.s};n.a2=q.a2||flip(q.a);n.l2=q.l2||flip(q.l);n.ts=q.ts||1;n.cs=q.cs===undefined?1:q.cs;n.sh=q.sh===undefined?n.t:q.sh;n.sy=q.sy||0;if(!ys)n.y=j.h[1];else n.up=q.up||0}
      else{n.a2=q.a2||q.a;n.l2=q.l2||q.l;n.f=j.f;n.f2=j.f2;if(!one){n.o='h';n.x=j.h[0];n.y=j.h[1]}}
      return n});
    NP.set(F,r);return r;
  }
  // Ausschnitt: alles, was im Lauf der Bewegung zu sehen ist
  const VB={};
  function view(n,F){
    if(VB[n])return VB[n];let x0=1e3,y0=1e3,x1=-1e3,y1=-1e3;const add=(x,y,r)=>{x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);y0=Math.min(y0,y-r);y1=Math.max(y1,y+r)};
    const Q=poses(F);Q.forEach((q,i)=>{const nx=Q[(i+1)%Q.length];[0,.25,.5,.75].forEach(u=>{const j=joints(F,blend(q,nx,u,F.v==='f'||F.cy));const ro=p=>{if(!q.rot)return p;const w=q.rot*R,x=p[0]-j.h[0],y=p[1]-j.h[1];return[j.h[0]+x*Math.cos(w)-y*Math.sin(w),j.h[1]+x*Math.sin(w)+y*Math.cos(w)]};if(j.f!==undefined)[[j.a,j.f],[j.a2,j.f2]].forEach(([p,w])=>{p=ro(V(p,20,w));add(p[0],p[1],5)});Object.entries(j).forEach(([k,p])=>{if(isArr(p))p=ro(p);if(isArr(p))add(p[0],p[1],k==='c'?14:k==='a'||k==='a2'?12:k==='w'||k==='w2'?({bb:21,ku:24,hammer:44}[F.w]||(F.w?12:6)):13);
      if(F.wp)add(j[F.wp[0]][0],j[F.wp[0]][1],32);
      if(F.v==='f'&&(F.w==='bb'||F.w==='bs')&&(k==='w'||k==='w2'))add(p[0]+(k==='w'?1:-1)*(F.bl===undefined?30:F.bl),p[1],F.w==='bb'?19:11)})})});
    (F.sc||[]).forEach(s=>{const[k,a,b,c,d]=s;if(k==='bench'){add(a,c,3);add(b,c,3)}else if(k==='pad'||k==='line'||k==='thin'){add(a,b,5);add(c,d,5)}else if(k==='box'){add(a,b,2);add(a+c,b+d,2)}else if(k==='wall')add(a,100,8);else if(k==='ball'||k==='wheel')add(a,b,c+3);else if(k==='fball')F.p.forEach(q=>{const j=joints(F,q);add(j.a[0]+a,j.a[1]+b,c+3)});else if(k==='hang')F.p.forEach(q=>{const j=joints(F,q),p=j[a];add(p[0]+b,p[1]+c+8,13)});else if(k==='bar')add(a,b,6);else if(k==='cone')add(a,170,8)});
    [F.c,F.c2].forEach(c=>c&&add(c[0],c[1],8));if(!F.nf)add(100,180,1);
    const w=Math.max(x1-x0,150),h=Math.max(y1-y0,150),s=Math.max(w,h*1.05),H=Math.max(h,s*.8);
    return VB[n]=[(x0+x1)/2-s/2,(F.nf?(y0+y1)/2-H/2:y1-H),s,H].map(f);
  }
  function at(F,s){ // Zeit → Haltung, Abschnitt der Anleitung
    const P=poses(F),n=P.length,bl=(a,b,u)=>blend(a,b,u,F.v==='f'||F.cy);if(n===1)return[P[0],1];
    if(F.cy){const d=F.cy,i=Math.floor(s/d)%n,u=(s/d)%1;return[bl(P[i],P[(i+1)%n],u),-1]}
    const w0=F.hold||.1,d=F.d&&n===2&&F.d.length===2?[F.d[0],w0,F.d[1],w0]:F.d||(n===2?[1.3,F.hold||.35,1.5,.7]:null);
    if(n===2){let x=s%(d[0]+d[1]+d[2]+d[3]);if(x<d[3])return[P[0],0];x-=d[3];if(x<d[0])return[bl(P[0],P[1],ease(x/d[0])),1];x-=d[0];if(x<d[1])return[P[1],1];x-=d[1];return[bl(P[1],P[0],ease(x/d[2])),2]}
    const g=F.d||P.map((_,i)=>i===n-1?1.1:.7),w=F.hold||.25,tot=g.reduce((a,b)=>a+b+w,0);let x=s%tot,i=0;while(x>=g[i]+w){x-=g[i]+w;i++}
    return[x<w?P[i]:bl(P[i],P[(i+1)%n],ease((x-w)/g[i])),i===n-1?2:i?1:x<w?0:1];
  }
  const ease=x=>x*x*(3-2*x);
  return{
    data:{},joints,poses,view,at,
    // SVG-Inhalt zur Zeit s; ohne s das Standbild für die Liste
    svg(n,muscle,s){const F=this.data[n],r=s===undefined?[poses(F)[F.still===undefined?(F.p.length===2?1:Math.min(1,F.p.length-1)):F.still],1]:at(F,s),j=joints(F,r[0]),v=view(n,F),m=M[muscle];
      const fl=F.top&&!F.sc?box(58,v[1]+4,84,v[3]-8,8,C('e2'),' opacity=".55"'):F.nf?'':`<path d="M${f(v[0]+6)} 180H${f(v[0]+v[2]-6)}" stroke="${C('line')}" stroke-width="3" stroke-linecap="round"/>`,body=(F.v==='f'?drawFront:drawSide)(j,F,m);
      const q=r[0],b=q.rot?`<g transform="rotate(${f(q.rot)} ${f(j.h[0])} ${f(j.h[1])})">${body}</g>`:body;
      return{step:r[1],html:fl+(F.bg||[]).map(i=>scene(i,j)).join('')+cable(F,j)+b}},
    draw(n,muscle,cls,label){const F=this.data[n];if(!F)return'';return`<svg viewBox="${view(n,F).join(' ')}" class="${cls}" ${label?`role="img" aria-label="${label}"`:'aria-hidden="true"'}>${this.svg(n,muscle).html}</svg>`}
  };
})();
// Haltungen und Umgebung je Bewegung. Ab der zweiten Haltung stehen nur die Unterschiede zur ersten (außer bei p0).
FIGUR.data={
'ab-roller':{w:'st',sc:[['disc','w',0,4,9]],p:[{o:'k',x:56,y:172,t:66,h:62,l:[180,270],f:270,a:{x:114,y:164}},{t:90,h:86,l:[222,270],a:{x:184,y:164}}]},
'ab-roller-bank':{w:'bs',sc:[['bench',24,84,158]],p:[{o:'k',x:62,y:150,t:96,h:92,l:[182,270],f:270,a:{x:128,y:166}},{t:104,h:98,l:[222,270],a:{x:170,y:166}}]},
'ab-roller-lh':{w:'bs',p:[{o:'k',x:56,y:172,t:66,h:62,l:[180,270],f:270,a:{x:114,y:164}},{t:90,h:86,l:[222,270],a:{x:184,y:164}}]},
'ab-roller-stehend':{w:'bs',p:[{o:'a',x:40,y:169,t:126,h:130,l:[146,190],a:{x:92,y:166}},{o:'t',x:42,y:177,t:84,h:80,l:[262,262],f:172,a:{x:222,y:164}}]},
'abduktion-band':{v:'f',sc:[['rubber','a','a2']],cy:0.5,p:[{l:[160,178],a:[150,230,0.8,0.8]},{x:112,l:[146,166],l2:[178,180]},{x:122},{x:110,l:[178,180],l2:[146,166]}]},
'abduktor':{v:'f',sc:[['pad',100,58,100,118,34],['pad',80,136,120,136,8],['line',100,140,100,177],['on','k',9,0,6],['on','k2',-9,0,6]],p:[{y:124,l:[168,178,0.2,0.9],a:[170,172]},{l:[104,176,0.7,0.9]}]},
'adduktion-band':{v:'f',sc:[['rubber','a',[190,160]]],p:[{x:92,l:[140,144],l2:[180,180],a:[150,230,0.8,0.8]},{l:[190,194]}]},
'adduktion-kabel':{v:'f',cp:'a',c:[184,160],p:[{x:92,l:[140,144],l2:[180,180],a:[150,230,0.8,0.8]},{l:[190,194]}]},
'adduktor':{v:'f',sc:[['pad',100,58,100,118,34],['pad',80,136,120,136,8],['line',100,140,100,177],['on','k',-9,0,6],['on','k2',9,0,6]],p:[{y:124,l:[104,176,0.7,0.9],a:[170,172]},{l:[168,178,0.2,0.9]}]},
'anfersen':{cy:0.2,p:[{o:'h',x:96,y:84,t:5,l:[176,215],l2:[184,240],a:[215,120],a2:[130,45]},{y:88,l:[178,184],l2:[182,300],a:[185,95],a2:[178,80]},{a:[130,45],a2:[215,120]},{y:88,l:[182,300],l2:[178,184],a:[178,80],a2:[185,95]}]},
'anfersen-sprung':{d:[0.3,0.1,0.3,0.3],p:[{o:'a',x:92,y:169,t:24,l:[126,202],a:[215,200]},{o:'h',x:96,y:66,t:2,l:[176,290],a:[120,90]}]},
'anfersen-sprung-ein':{d:[0.3,0.1,0.3,0.3],p:[{o:'a',x:92,y:169,t:20,l:[140,198],a:[215,200],l2:[110,170]},{o:'h',x:96,y:66,t:2,l:[178,290],a:[120,90],l2:[110,180]}]},
'anti-gravity':{w:'bs',sc:[['pad',62,150,128,100,9],['line',96,126,96,177]],p:[{o:'h',x:72,y:130,t:52,h:40,l:{x:38,y:165},f:120,a:[20,16,1]},{a:[62,62]}]},
'aqua-jogging':{front:0,sc:[['water',20,52]],nf:1,cy:0.3,p:[{o:'h',x:96,y:84,t:4,l:[112,205],l2:[206,255],a:[215,120],a2:[130,45]},{y:88,l:[170,188],l2:[168,285],a:[185,95],a2:[178,80]},{l:[206,255],l2:[112,205],a:[130,45],a2:[215,120]},{y:88,l:[168,285],l2:[170,188],a:[178,80],a2:[185,95]}]},
'arm-sprint':{cy:0.3,p:[{o:'h',x:88,y:126,t:3,l:{x:118,y:169},l2:[182,270],f2:270,a:[215,120],a2:[130,45]},{a:[130,45],a2:[215,120]}]},
'arnold':{v:'f',w:'db',d:[0.8,1.1,1.4],hold:0.3,sc:[['pad',100,62,100,120,34],['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{y:128,l:[160,180,0.2,0.8],a:[172,350,0.8,0.9]},{a:[110,0]},{a:[12,-2]}]},
'arnold-kb':{v:'f',w:'ku',w2:'',d:[0.8,1.1,1.4],hold:0.3,p:[{l:[172,178],a:[172,350,0.8,0.9],a2:[150,230,0.8,0.8]},{a:[110,0]},{a:[12,-2]}]},
'around-world':{v:'f',top:1,nf:1,w:'db',sc:[['pad',100,54,100,126,40]],p:[{y:112,l:[172,179],cs:1,a:[172,174]},{a:[12,4]}]},
'atlas-stein':{w:'stein',d:[1,0.8,1.1],hold:0.4,p:[{o:'a',x:92,y:169,l:[100,194],t:78,a:{x:112,y:150},h:50},{t:46,l:[92,205],a:[120,92],h:6},{t:-4,l:[178,183],a:[108,75],h:2}]},
'aufrechtes-rudern':{v:'f',w:'bb',p:[{l:[172,178],a:[188,184]},{a:[78,232,1,0.9]}]},
'aufrechtes-rudern-band':{v:'f',w:'',p:[{l:[172,178],a:[188,184]},{a:[78,232,1,0.9]}],sc:[['rubber','w','a'],['rubber','w2','a2']]},
'aufrechtes-rudern-kabel':{v:'f',w:'st',p:[{l:[172,178],a:[188,184]},{a:[78,232,1,0.9]}],c:[100,172],cm:1,nt:1,bl:10},
'aufrechtes-rudern-kh':{v:'f',w:'db',p:[{l:[172,178],a:[188,184]},{a:[78,232,1,0.9]}]},
'aufrechtes-rudern-kh-ein':{v:'f',w:'db',p:[{l:[172,178],a:[188,184],a2:[150,230,0.8,0.8]},{a:[78,232,1,0.9]}],w2:''},
'aufrechtes-rudern-multi':{v:'f',w:'bs',p:[{l:[172,178],a:[188,184]},{a:[78,232,1,0.9]}],bg:[['rail',26],['rail',174]]},
'ausfall-breit':{v:'f',w:'bb',hf:1,p:[{x:100,y:97,l:{x:140,y:169},l2:{x:60,y:169},a:[150,20,0.7,0.9]},{x:122,y:118,t:6}]},
'ausfall-drehen':{p:[{o:'h',x:92,y:88,t:2,l:{x:93,y:169},l2:{x:91,y:169},a:[14,12,8,26]},{x:63,y:126,l2:{x:30,y:161},a:[100,60,1,1],f2:125,a2:[130,80]}]},
'ausfall-gehen':{p:[{o:'h',x:92,y:88,t:3,l:{x:93,y:169},l2:{x:91,y:169},a:[3,44,-13,25]},{x:96,y:126,l:{x:126,y:169},l2:{x:62,y:161},f2:125}]},
'ausfall-gehen-lh':{w:'bb',p:[{o:'h',x:92,y:88,t:3,l:{x:93,y:169},l2:{x:91,y:169},a:[-7,-4,-5,23]},{x:96,y:126,l:{x:126,y:169},l2:{x:62,y:161},f2:125}]},
'ausfall-kb':{w:'kb',w2:'',p:[{o:'h',x:92,y:88,t:3,l:{x:93,y:169},l2:{x:91,y:169},a:[180,180],a2:[175,170]},{x:96,y:126,t:22,l:{x:126,y:169},l2:{x:62,y:161},a:[165,170],a2:[165,170],f2:125}]},
'ausfall-sprint':{w:'bs',bg:[['rail',97]],d:[0.3,0.1,0.5,0.4],p:[{o:'h',x:96,y:122,t:5,l:{x:122,y:169},l2:{x:66,y:161},f2:125,a:[-7,-4,-5,23]},{y:80,l:[165,190],l2:[195,205]}]},
'ausfall-sprung':{d:[0.3,0.1,0.3,0.3],p:[{o:'h',x:96,y:122,t:5,l:{x:122,y:169},l2:{x:66,y:161},f2:125,a:[215,120],a2:[130,50]},{y:66,l:[150,190],l2:[205,215],a:[130,50],a2:[215,120]}]},
'ausfall-zurueck':{w:'db',p:[{o:'h',x:92,y:88,t:3,l:{x:93,y:169},l2:{x:91,y:169},a:[180,180]},{x:63,y:126,l2:{x:30,y:161},f2:125}]},
'ausfall-zurueck-hoch':{w:'bb',bg:[['box',70,178,50,16]],p:[{o:'h',x:92,y:88,t:3,l:{x:93,y:169},l2:{x:91,y:169},a:[-7,-4,-5,23]},{x:63,y:132,l2:{x:26,y:174},f2:125}]},
'auto-kreuzheben':{sc:[['lev',200,160,'w',0,0]],w:'st',p:[{o:'a',x:92,y:169,l:[97,200],t:50,a:{x:93,y:155},h:50},{t:3,l:[178,183],a:{x:95,y:94},h:2}]},
'balance-ball':{sc:[['ball',88,148,30]],p:[{o:'h',x:84,y:108,t:100,h:92,l:[238,240],a:{x:136,y:172}},{t:98,h:86,l:[272,272]}]},
'balance-board':{v:'f',cy:0.8,bg:[['disc',100,172,8]],sc:[['line',62,163,138,163,5]],p:[{y:82,t:-5,l:[164,174],a:[100,96],a2:[84,80]},{t:5,a:[84,80],a2:[100,96]}]},
'ball-brustpass':{w:'mb',d:[0.3,0.3,0.9,0.6],p:[{o:'h',x:92,y:94,t:6,l:{x:112,y:169},l2:{x:70,y:166},a:[14,16,1]},{x:98,t:14,a:[54,2,0]}]},
'ball-brustpass-knie':{w:'mb',d:[0.3,0.3,0.9,0.6],p:[{o:'k',x:78,y:172,t:-4,h:-4,l:[172,270],f:270,a:[14,16,1]},{t:20,l:[192,270],a:[54,-4,0]}]},
'ball-dreipunkt':{w:'mb',d:[0.4,0.3,0.9,0.6],p:[{o:'h',x:72,y:112,t:78,h:60,l:{x:94,y:169},l2:{x:40,y:162},f2:128,a:{x:134,y:158}},{x:92,y:96,t:34,h:20,l:{x:124,y:169},l2:{x:50,y:163},a:[54,-4,0]}]},
'ball-heranziehen':{sc:[['fball',0,28,26]],p:[{o:'h',x:96,y:130,t:82,h:74,l:{x:18,y:122},a:{x:150,y:174}},{x:108,y:112,t:100,h:92,l:{x:78,y:122,s:-1}}]},
'ball-liegend':{w:'mb',d:[0.3,0.3,0.9,0.6],p:[{o:'h',x:104,y:166,t:-90,h:-90,l:{x:142,y:169},a:[18,-10,1]},{a:[2,-54,0]}]},
'ball-rueckwaerts':{w:'mb',d:[0.4,0.3,1,0.6],p:[{o:'a',x:92,y:169,t:44,l:[116,204],a:[150,160]},{t:-16,l:[184,182],a:[-10,-16],h:-20}]},
'ball-schaufel':{w:'mb',d:[0.4,0.3,1,0.6],p:[{o:'a',x:92,y:169,t:44,l:[116,204],a:[160,176]},{t:0,l:[180,182],a:[62,56]}]},
'ball-slam':{w:'mb',d:[0.3,0.3,1,0.6],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[6,2]},{t:58,l:[130,200],a:[150,160],h:54}]},
'ball-slam-ein':{w:'mb',w2:'',d:[0.3,0.3,1,0.6],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[6,2],a2:[170,160]},{t:58,l:[130,200],a:[150,160],h:54}]},
'ball-ueberkopf-wurf':{w:'mb',d:[0.3,0.3,1,0.6],p:[{o:'h',x:92,y:92,t:-6,h:0,l:{x:116,y:169},l2:{x:70,y:166},a:[6,-60]},{x:98,t:22,h:14,a:[62,58]}]},
'band-auseinander':{v:'f',w:'rb',p:[{l:[172,178],a:[88,86,0.3,0.3]},{a:[93,90]}]},
'band-druecken':{w:'st',band:'a',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[12,0,1],h:0},{a:[2,-53,0]}]},
'band-flys-hinten':{v:'f',sc:[['rubber','w',[100,60]],['rubber','w2',[100,60]]],p:[{l:[172,178],a:[88,86,0.3,0.3]},{a:[93,90]}]},
'band-kickback':{sc:[['rubber','a',[170,162]]],p:[{o:'h',x:96,y:88,t:12,l:[172,178],l2:[178,182],a:{x:146,y:60}},{t:20,l:[212,216]}]},
'bank':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-16,1]}]},
'bank-band':{w:'bb',sc:[['bench',34,116,140]],band:[52,178],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-16,1]}]},
'bank-brett':{w:'bb',sc:[['bench',34,116,140],['pad',66,112,82,112,6]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[13,-22,1]}]},
'bank-eng':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[20,-14,1]}]},
'bank-eng-kh':{w:'dv',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[20,-14,1]}]},
'bank-eng-multi':{w:'bs',sc:[['bench',34,116,140]],bg:[['rail',70]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[14,-52,0]},{a:[18,-14,1]}]},
'bank-eng-sz':{w:'bs',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[20,-14,1]}]},
'bank-eng-umgekehrt':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[24,-14,1]}]},
'bank-entlastet':{w:'bb',sc:[['bench',34,116,140]],band:[54,20],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-16,1]}]},
'bank-hals':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[0,-54,0]},{a:[-4,-20,1]}]},
'bank-jm':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[2,-54,0]},{a:[8,-22,1]}]},
'bank-kette':{w:'bb',sc:[['bench',34,116,140],['hang','w',0,40]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-16,1]}]},
'bank-kh':{w:'db',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-16,1]}]},
'bank-kh-ein':{w:'db',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0],a2:[120,40]},{a:[12,-16,1]}],w2:''},
'bank-kh-neutral':{w:'dv',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-16,1]}]},
'bank-multi':{w:'bs',sc:[['bench',34,116,140]],bg:[['rail',66]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[10,-53,0]},{a:[12,-16,1]}]},
'bank-pins':{w:'bb',sc:[['bench',34,116,140],['box',20,118,22,60]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-20,1]}]},
'bankdips':{sc:[['bench',24,72,130]],p:[{o:'h',x:84,y:122,t:0,l:{x:152,y:169},a:{x:64,y:124}},{y:150,t:-4}]},
'bankdips-gewicht':{sc:[['bench',24,72,130],['bench',142,182,134],['disc','h',24,-14,12]],p:[{o:'h',x:84,y:122,t:0,l:{x:156,y:126},a:{x:64,y:124}},{y:150,t:-4}]},
'bankhuepfen':{sc:[['bench',66,128,146]],d:[0.3,0.3,0.3],hold:0.1,p:[{o:'h',x:46,y:104,t:32,l:{x:42,y:169},a:[220,205]},{x:96,y:72,t:16,l:[62,180],a:[80,60]},{x:150,t:30,l:{x:154,y:169},a:[130,110]}]},
'bankstuetz-trizeps':{sc:[['bar',140,104]],p:[{o:'t',x:30,y:177,t:48,h:40,l:[228,228],f:140,a:{x:140,y:100}},{t:62,h:60,l:[242,242]}]},
'battle-ropes':{cy:0.2,sc:[['cord','w',196,174],['cord','w2',196,176]],p:[{o:'a',x:92,y:169,t:26,l:[128,200],a:[120,70],a2:[140,110]},{a:[140,110],a2:[120,70]}]},
'bein-hinten':{sc:[['line',152,92,152,177],['line',138,92,166,92]],p:[{o:'h',x:96,y:88,t:4,l:[176,180],l2:[178,182],a:{x:146,y:88}},{t:12,l:[212,226]}]},
'bein-pendel':{sc:[['line',142,92,142,177],['line',128,92,156,92]],p:[{o:'h',x:96,y:88,t:2,l:[214,220],l2:[179,182],a:[140,80]},{l:[112,112]}]},
'bein-seit':{v:'f',sc:[['line',48,92,48,177],['line',34,92,62,92]],p:[{x:96,l:[182,184],l2:[180,180],a:[150,230,0.8,0.8],a2:[130,120]},{l:[122,124]}]},
'beinbeuger-ball':{sc:[['fball',0,26,24]],p:[{o:'s',x:48,y:166,t:-112,h:-88,l:[75,78],a:{x:103,y:172}},{l:[20,125]}]},
'beinbeuger-band':{sc:[['bench',58,106,140],['rubber','a',[180,160]]],p:[{o:'h',x:80,y:128,t:0,l:[90,140],a:[172,165]},{l:[90,205]}]},
'beinbeuger-liegend':{sc:[['bench',70,172,136],['on','a',0,-9,6]],p:[{o:'h',x:104,y:124,t:90,h:80,l:[270,272],a:{x:160,y:150}},{l:[270,385]}]},
'beinbeuger-manuell':{sc:[['go','a',90,-34,-14]],p:[{o:'h',x:104,y:166,t:90,h:66,l:[270,272],l2:[270,271],a:[92,88]},{l:[270,375]}]},
'beinbeuger-sitz':{sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['on','a',0,8,6]],p:[{o:'h',x:80,y:128,t:0,l:[90,98],a:[172,165]},{l:[90,196]}]},
'beinbeuger-stehend':{sc:[['line',124,60,124,176],['pad',112,88,112,112,7],['on','a',-2,8,6]],p:[{o:'h',x:96,y:88,t:14,l:[178,184],a:{x:124,y:76},l2:[177,184]},{l:[180,282]}]},
'beine-heben-bank':{sc:[['bench',96,180,136]],p:[{o:'h',x:104,y:124,t:90,h:80,l:[222,240],a:{x:160,y:148}},{l:[272,272]}]},
'beinheben':{sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:[91,91],a:[94,92]},{l:[6,6]}]},
'beinheben-haengend':{nf:1,sc:[['bar',104,14,214]],p:[{o:'h',x:100,y:114,t:0,l:[178,182],a:{x:104,y:14}},{x:98,t:-10,l:[84,84]}]},
'beinheben-multi':{w:'bs',wp:['a',0,-14],bg:[['rail',100]],sc:[['bench',34,112,140]],p:[{o:'h',x:100,y:128,t:-90,h:-90,l:[6,4],a:[94,92]},{y:114,t:-106}]},
'beinheben-vf':{p:[{o:'h',x:88,y:128,t:84,h:78,l:[180,270],a:[180,180],l2:[180,270]},{l:[284,284]}]},
'beinpresse':{sc:[['pad',52,150,30,92],['pad',58,154,84,160],['line',56,156,56,177],['line',96,176,176,76,4],['plate']],p:[{o:'h',x:72,y:142,t:-38,l:[62,-52,0],a:[172,110],f:2},{l:[40,-36,0]}]},
'beinstrecker':{sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['on','a',7,-4,6]],p:[{o:'h',x:80,y:128,t:0,l:[90,184],a:[172,165]},{l:[90,96]}]},
'beinstrecker-ein':{sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['on','a',7,-4,6]],p:[{o:'h',x:80,y:128,t:0,l:[90,184],a:[172,165],l2:[90,184]},{l:[90,96]}]},
'bergsteiger':{cy:0.3,p:[{o:'h',x:82,y:134,t:76,h:68,l:[252,253],l2:[2.5,29.7,-1],a:{x:132,y:174}},{l:[2.5,29.7,-1],l2:[252,253]}]},
'boden-druecken':{w:'bb',p:[{o:'h',x:104,y:166,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[22,20,-3,20]}]},
'boden-druecken-bein':{w:'ku',w2:'',p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[72,84],a:[3,-54,0],a2:[92,90],l2:[90,91]},{a:[22,20,-3,20]}]},
'boden-druecken-kb':{w:'ku',w2:'',p:[{o:'h',x:104,y:166,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0],a2:[92,90]},{a:[22,20,-3,20]}]},
'boden-druecken-kb-wechsel':{w:'ku',p:[{o:'h',x:104,y:166,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0],a2:[22,20,-3,20]},{a:[22,20,-3,20],a2:[3,-54,0]}]},
'boden-druecken-kh':{w:'dv',p:[{o:'h',x:104,y:166,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[22,20,-3,20]}]},
'body-up':{p:[{o:'t',x:28,y:177,t:84,h:78,l:[264,264],f:172,a:{x:166,y:172}},{t:72,h:66,l:[252,252]}]},
'bottoms-up':{d:[0.9,0.8,1.3],hold:0.2,p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[88,90],a:{x:113,y:172}},{l:[8,104]},{y:151,t:-108,l:[2,2]}]},
'bottoms-up-clean':{w:'ku',w2:'',d:[0.5,0.4,0.8,0.3],p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122},a2:[172,160]},{t:2,l:[178,183],a:[150,20],h:0}]},
'boxsack':{sc:[],bg:[['line',158,-20,158,30,3],['pad',158,46,158,128,26]],d:[0.3,0.3,0.9,0.6],p:[{o:'h',x:94,y:94,t:-4,l:{x:114,y:169},l2:{x:70,y:166},a:[20,14,1],a2:[14,24,1]},{x:100,t:14,a:[50,8,0]}]},
'bradford':{w:'bb',d:[0.9,0.9,0.9],hold:0.3,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[12,4,1],h:0},{a:[4,-40,1]},{a:[-9,-8,1]}]},
'bradford-sitz':{w:'bb',sc:[['bench',58,106,140]],d:[0.9,0.9,0.9],hold:0.3,p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[12,4,1],h:0},{a:[4,-40,1]},{a:[-9,-8,1]}]},
'brett-schwimmen':{nf:1,bg:[['water',16,74]],sc:[['load','w',8,-3,40,6]],cy:0.3,p:[{o:'h',x:96,y:92,t:86,h:70,l:[280,272],l2:[260,262],a:[88,88]},{l:[260,262],l2:[280,272]}]},
'bruecke':{p:[{o:'s',x:48,y:166,t:-90,h:-90,l:{x:134,y:169},a:{x:104,y:172}},{t:-117}]},
'bruecke-band':{sc:[['rubber','h',[96,176],1]],p:[{o:'s',x:48,y:166,t:-90,h:-90,l:{x:134,y:169},a:{x:104,y:172}},{t:-117}]},
'bruecke-ein':{p:[{o:'s',x:48,y:166,t:-90,h:-90,l:{x:134,y:169},a:{x:104,y:172},l2:[62,60]},{t:-117,l2:[58,58]}]},
'bruecke-lh':{w:'bb',wp:['h',14,0],p:[{o:'s',x:48,y:166,t:-90,h:-90,l:{x:134,y:169},a:{x:92,y:150}},{t:-117,a:{x:92,y:130}}]},
'brust-iso':{v:'f',hold:2,p:[{l:[172,178],a:[98,284,0.9,0.7]},{t:0}]},
'brustpresse':{w:'st',sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['lev',38,30,'w',0,0]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[14,16,1]},{a:[54,10,0]}]},
'brustpresse-liegend':{w:'st',sc:[['bench',34,116,140],['lev',16,60,'w',0,0]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[3,-54,0]},{a:[12,-16,1]}]},
'brustschwimmen':{nf:1,bg:[['water',16,74]],cy:0.5,p:[{o:'h',x:96,y:92,t:90,h:86,l:[270,270],l2:[270,270],a:[90,90]},{t:78,h:60,l:[262,300],l2:[262,300],a:[120,70]},{l:[222,300],l2:[222,300],a:[150,40]}]},
'bulgarisch':{bg:[['rail',100]],w:'bs',sc:[['bench',14,52,134]],p:[{o:'h',x:96,y:92,t:6,l:{x:112,y:169},l2:{x:42,y:128},f2:255,a:[-7,-4,-5,23]},{x:90,y:126,t:12}]},
'bulgarisch-kh':{w:'db',sc:[['box',20,140,40,38]],p:[{o:'h',x:88,y:88,t:8,l:{x:92,y:169},l2:{x:42,y:134},f2:255,a:[180,180]},{x:76,y:128,t:34}]},
'bulgarisch-schlinge':{sc:[['cord','a2',30,0]],p:[{o:'h',x:96,y:92,t:6,l:{x:112,y:169},l2:{x:42,y:132},f2:255,a:[3,44,-13,25]},{x:90,y:126,t:12}]},
'burpee':{d:[0.5,0.4,0.5,0.4,0.5],hold:0.1,p:[{o:'h',x:92,y:86,t:4,l:{x:92,y:169},a:[184,170]},{x:84,y:140,t:52,h:40,a:{x:124,y:174}},{x:72,y:146,t:76,h:68,l:[254,254],a:{x:134,y:174}},{x:84,y:140,t:52,h:40,a:{x:124,y:174}},{y:62,t:2,l:[178,184],a:[14,6]}]},
'butt-vacuum':{hold:2.5,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[3,44,-13,25]},{t:6}]},
'butterfly':{v:'f',sc:[['pad',100,62,100,120,34],['pad',78,140,122,140,8],['line',100,144,100,177],['lev',100,10,'w',0,-6],['lev',100,10,'w2',0,-6]],p:[{y:128,l:[160,180,0.2,0.8],a:[92,88,1,0.9]},{a:[92,90,0.3,-0.6]}]},
'carioca':{v:'f',cy:0.3,p:[{x:86,l:[160,178],a:[95,92]},{x:100,l:[176,180],l2:[202,186]},{x:114},{x:100,l:[200,186],l2:[176,180]}]},
'chinup':{nf:1,sc:[['bar',108,18,200]],p:[{o:'h',x:102,y:120,t:2,l:[168,222],a:{x:108,y:18}},{x:96,y:80,t:-10}]},
'chinup-ein':{nf:1,sc:[['bar',108,18,200]],p:[{o:'h',x:102,y:120,t:2,l:[168,222],a:{x:108,y:18},a2:[150,60]},{x:96,y:80,t:-10}]},
'circus-bell':{w:'db',w2:'',d:[0.4,0.3,1],hold:0.3,p:[{o:'a',x:92,y:169,t:2,l:[178,183],a:[9,-3,6,25],h:0,a2:[172,160]},{t:4,l:[150,196]},{a:[2,-53,0]}]},
'clean':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:20,l:[90,213],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'clean-block':{w:'bb',sc:[['box',126,146,24,32]],d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[135,192],t:52,a:{x:104,y:136},h:50},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:20,l:[90,213],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'clean-jerk':{w:'bb',d:[0.5,0.3,0.8,0.4,0.9,1.2],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:20,l:[90,213],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0},{o:'h',x:96,y:110,t:2,l:{x:120,y:169},l2:{x:66,y:161},f2:125,a:[0,-54,0],h:0},{t:3,l:[178,183],a:[0,-54,0],h:0}]},
'clean-press':{w:'bb',d:[0.5,0.3,0.8,1,1.2],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:12,l:[122,203],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0},{t:3,l:[178,183],a:[0,-54,0],h:0}]},
'clean-pull':{w:'bb',d:[0.7,0.2,1.2,0.6],p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:106,y:72},h:0,f:104}]},
'cocoon':{p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[90,90],a:[-88,-88]},{t:-58,h:-36,l:[14,108],a:[58,70]}]},
'conan':{sc:[['lev',196,60,'w',0,8]],cy:0.4,p:[{o:'h',x:96,y:91,t:0,l:[158,172],l2:[200,216],a:[12,16,14,26]},{y:88,l:[178,182],l2:[172,222]},{l:[200,216],l2:[158,172]},{y:88,l:[172,222],l2:[178,182]}]},
'crossover':{v:'f',c:[190,16],c2:[10,16],p:[{l:[170,178],a:[96,84]},{a:[150,214,0.9,0.8]}]},
'crossover-band':{v:'f',band:[192,52],p:[{l:[170,178],a:[92,88]},{a:[92,90,0.3,-0.6]}]},
'crossover-ein':{v:'f',c:[190,40],p:[{l:[170,178],a:[92,86],a2:[150,230,0.8,0.8]},{a:[120,250,0.6,0.8]}]},
'crossover-tief':{v:'f',c:[190,166],c2:[10,166],p:[{l:[170,178],a:[140,132]},{a:[88,272,0.3,0.8]}]},
'crosstrainer':{bg:[['wheel',40,150,24],['line',30,177,170,177,5],['line',140,60,146,177,5]],cy:0.4,p:[{o:'h',x:96,y:86,t:5,l:{x:118,y:162},l2:{x:78,y:162},f:90,f2:90,a:{x:110,y:70},a2:{x:142,y:70}},{l:{x:98,y:154},l2:{x:98,y:168},a:{x:126,y:70},a2:{x:126,y:70}},{l:{x:78,y:162},l2:{x:118,y:162},a:{x:142,y:70},a2:{x:110,y:70}},{l:{x:98,y:168},l2:{x:98,y:154},a:{x:126,y:70},a2:{x:126,y:70}}]},
'crunch':{p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[-3,-17,17,-12]},{t:-62,h:-40}]},
'crunch-arme-lang':{p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[-88,-88]},{t:-62,h:-40,a:[-58,-58]}]},
'crunch-ball':{sc:[['ball',88,150,28]],p:[{o:'h',x:104,y:118,t:-98,h:-96,l:{x:142,y:169},a:[-3,-17,17,-12]},{t:-62,h:-40}]},
'crunch-beine-ball':{sc:[['ball',136,150,26]],p:[{o:'h',x:104,y:166,t:-90,h:-86,l:[10,92],a:[-3,-17,17,-12]},{t:-62,h:-40}]},
'crunch-beine-hoch':{p:[{o:'h',x:104,y:166,t:-90,h:-86,l:[10,92],a:[-3,-17,17,-12]},{t:-62,h:-40}]},
'crunch-bosu':{w:'st',c:[10,168],sc:[['ball',88,166,16]],p:[{o:'h',x:104,y:146,t:-96,h:-90,l:{x:142,y:169},a:[-3,-17,17,-12]},{t:-60,h:-40}]},
'crunch-diagonal':{p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[-3,-17,17,-12]},{t:-62,h:-40,a:[16,2,28,10],l2:[20,110]}]},
'crunch-ellenbogen-knie':{p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[-3,-17,17,-12],l2:[20,92]},{t:-62,h:-40,a:[16,2,28,10],l2:[4,100]}]},
'crunch-fersen':{v:'f',top:1,nf:1,d:[0.8,0.8],p:[{y:106,l:[160,178,0.6,0.6],t:7,a:[168,176],a2:[160,150]},{t:-7,a:[160,150],a2:[168,176]}]},
'crunch-geraet':{w:'st',sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['lev',34,60,'w',0,0]],p:[{o:'h',x:80,y:128,t:-4,l:[90,180],a:[6,-16,22,-2]},{t:38,h:50}]},
'crunch-gewicht':{w:'mb',p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[4,0]},{t:-62,h:-40,a:[8,4]}]},
'crunch-negativ':{sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[-3,-17,17,-12]},{t:-74,h:-52}]},
'crunch-negativ-schraeg':{sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[-3,-17,17,-12]},{t:-66,h:-46,a:[14,2,26,8]}]},
'cuban':{v:'f',w:'db',d:[0.9,1,1.4],hold:0.3,p:[{l:[172,178],a:[92,180]},{a:[92,2]},{a:[14,-2]}]},
'curl-bank-hoch':{w:'bb',sc:[['bench',70,140,96]],p:[{o:'h',x:88,y:84,t:90,h:84,l:[262,262],a:[180,180]},{a:[180,52]}]},
'curl-drag':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[184,172]},{a:[216,58]}]},
'curl-hammer':{w:'dv',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}]},
'curl-hammer-wechsel':{w:'dv',d:[1.1,1.1],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[176,38],a2:[181,174]},{a:[181,174],a2:[176,38]}]},
'curl-kabel':{w:'st',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}],c:[156,168]},
'curl-kabel-ein':{w:'st',c:[156,168],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174],a2:[3,44,-13,25]},{a:[176,38]}]},
'curl-kabel-hoch':{v:'f',w:'',c:[192,26],c2:[8,26],p:[{l:[172,178],a:[90,84]},{a:[90,-36]}]},
'curl-kabel-reverse':{w:'st',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}],c:[156,168]},
'curl-kabel-seil':{w:'ro',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}],c:[156,168]},
'curl-kh':{w:'db',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}]},
'curl-kh-wechsel':{w:'db',d:[1.1,1.1],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[176,38],a2:[181,174]},{a:[181,174],a2:[176,38]}]},
'curl-lh':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}]},
'curl-liegend':{w:'db',sc:[['bench',34,116,122]],p:[{o:'h',x:104,y:110,t:-90,h:-90,l:{x:140,y:169},a:[172,172]},{a:[168,38]}]},
'curl-liegend-hoch':{w:'st',c:[60,4],sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[8,2]},{a:[6,-118]}]},
'curl-liegend-kabel':{w:'st',c:[186,160],p:[{o:'h',x:104,y:166,t:-90,h:-90,l:{x:146,y:169},a:[92,90]},{a:[92,-42]}]},
'curl-reverse':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}]},
'curl-reverse-kh':{w:'db',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}]},
'curl-scheibe':{w:'pl',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}]},
'curl-schraeg':{w:'db',sc:[['pad',66,142,30,84,9],['pad',68,142,104,142],['line',86,146,86,177],['line',46,116,46,177]],p:[{o:'h',x:84,y:128,t:-34,h:-16,l:[88,180],a:[184,182]},{a:[182,46]}]},
'curl-schraeg-hammer':{w:'dv',sc:[['pad',66,142,30,84,9],['pad',68,142,104,142],['line',86,146,86,177],['line',46,116,46,177]],p:[{o:'h',x:84,y:128,t:-34,h:-16,l:[88,180],a:[184,182]},{a:[182,46]}]},
'curl-schraeg-lh':{w:'bb',sc:[['pad',66,142,30,84,9],['pad',68,142,104,142],['line',86,146,86,177],['line',46,116,46,177]],p:[{o:'h',x:84,y:128,t:-34,h:-16,l:[88,180],a:[150,140]},{a:[158,30]}]},
'curl-schraeg-wechsel':{w:'db',sc:[['pad',66,142,30,84,9],['pad',68,142,104,142],['line',86,146,86,177],['line',46,116,46,177]],d:[1.1,1.1],p:[{o:'h',x:84,y:128,t:-34,h:-16,l:[88,180],a:[182,46],a2:[184,182]},{a:[184,182],a2:[182,46]}]},
'curl-sitz':{w:'db',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[181,178]},{a:[176,40]}]},
'curl-sz':{w:'bs',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}]},
'curl-sz-band':{w:'bs',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[181,174]},{a:[176,38]}],band:'a'},
'd-arme-hoch':{hold:2.2,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[120,60]},{t:0,a:[2,2],h:0}]},
'd-armkreise':{v:'f',hold:2.2,cy:0.3,p:[{l:[172,178],a:[84,80]},{a:[100,98]}]},
'd-armschwung':{hold:0.1,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[196,190]},{a:[20,18]}]},
'd-ball-brust':{hold:2.2,sc:[['ball',148,152,26]],p:[{o:'h',x:72,y:128,t:84,h:78,l:[180,270],a:[88,178]},{t:100,h:94,a:[78,150]}]},
'd-ball-haengen':{hold:2.2,sc:[['ball',88,148,30]],p:[{o:'h',x:84,y:110,t:100,h:96,l:{x:36,y:166},f:130,a:{x:138,y:172}},{t:118,h:140,l:{x:40,y:166}}]},
'd-ball-umarmen':{hold:2.2,sc:[['ball',116,150,28]],p:[{o:'h',x:72,y:120,t:28,l:{x:84,y:169},a:[104,96]},{y:130,t:46,a:[118,80],h:50}]},
'd-becken':{hold:1,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[3,44,-13,25]},{t:10,l:[170,188]}]},
'd-bein-aussen':{v:'f',hold:2.2,top:1,nf:1,p:[{y:104,l:[176,180],a:[160,150]},{l:[128,128]}]},
'd-bein-gurt':{hold:2.2,sc:[['rubber','w','a']],p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[60,62],a:[60,50],l2:[90,90]},{l:[14,14],a:[40,46]}]},
'd-bein-hoch':{hold:2.2,p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[56,70],a:[50,40],l2:{x:134,y:169}},{l:[10,10],a:[42,28]}]},
'd-bein-partner':{hold:2.2,sc:[['go','a',-80,0,0]],p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[50,50],a:[100,96],l2:[90,90]},{l:[8,8]}]},
'd-bein-quer':{v:'f',hold:2.2,top:1,nf:1,p:[{y:104,l:[176,180],a:[92,90]},{l2:[215,222,0.9,0.9]}]},
'd-bein-seit-schwung':{v:'f',hold:0.3,top:1,nf:1,p:[{y:104,l:[176,180],a:[92,90]},{l2:[238,240,0.9,0.9]}]},
'd-bein-strecken-stuhl':{hold:2.2,sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:{x:72,y:138},l2:[90,180]},{l:[88,88],f:-14}]},
'd-bizeps-sitz':{hold:2.2,p:[{o:'h',x:92,y:164,t:-14,l:{x:132,y:169},a:{x:52,y:173}},{x:108,t:-30,l:{x:140,y:169},h:-14}]},
'd-bizeps-stehend':{hold:2.2,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[196,196]},{t:2,a:[224,224]}]},
'd-blick-decke':{hold:2.2,p:[{o:'k',x:78,y:172,l:[180,270],f:270,t:3,a:[196,200]},{l:[184,270],t:-58,a:{x:44,y:162},h:-76}]},
'd-brust-partner':{hold:2.2,sc:[['bench',58,106,140],['go','e',-90,0,-6]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[-3,-17,17,-12]},{t:-4,a:[-5,-17,6,-26]}]},
'd-brust-schwung':{v:'f',hold:0.2,p:[{l:[172,178],a:[92,90,0.3,-0.5]},{a:[92,88]}]},
'd-ellenbogen-hinten':{hold:2.2,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[2,46,-15,24]},{t:-2,a:[-4,44,-22,20]}]},
'd-ellenbogenkreise':{v:'f',hold:2.2,cy:0.6,p:[{l:[172,178],a:[60,318,0.9,0.8]},{a:[116,344,0.9,0.9]}]},
'd-figur-vier':{hold:2.2,p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[40,150],a:[60,60],l2:[36,118]},{l:[8,120],a:[54,40],l2:[6,92]}]},
'd-gesaess-partner':{hold:2.2,sc:[['go','k',-90,0,0]],p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[40,130],a:[100,96],l2:[90,90]},{l:[-4,110]}]},
'd-gesaess-sitz':{hold:2.2,sc:[['bench',58,106,140],['go','s',60,-30,-16]],p:[{o:'h',x:80,y:128,t:0,l:[96,112],a:{x:112,y:122},l2:[90,180]},{t:36,h:34}]},
'd-graetsche-partner':{v:'f',hold:2.2,top:1,nf:1,p:[{y:104,l:[168,170],a:[92,90]},{l:[126,126]}]},
'd-graetsche-sitz':{v:'f',hold:2.2,p:[{y:150,l:[108,104],a:[160,176]},{ts:0.6,cs:0.6,a:[150,172]}]},
'd-halbe-heuschrecke':{hold:2.2,p:[{o:'h',x:92,y:166,t:90,h:66,l:[270,330],a:[262,280],l2:[270,270]},{t:74,h:62,l:[284,380],a:[262,290]}]},
'd-handgelenk-ziehen':{v:'f',hold:2.2,p:[{l:[172,178],a:[200,206],a2:[176,160]},{a:[258,262,0.9,0.9],a2:[150,70,0.8,0.8]}]},
'd-handkreisen':{hold:2.2,cy:0.5,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[92,90],hb:50},{hb:130}]},
'd-hang':{v:'f',hold:2.2,sc:[['line',40,-12,170,-12,5]],p:[{y:88,l:[170,178],a:{x:120,y:-10},a2:[176,178]},{y:98,l:[158,196]}]},
'd-hueftbeuger-kniend':{hold:2.2,p:[{o:'h',x:86,y:128,t:2,l:{x:118,y:169},l2:[186,270],f2:270,a:[3,44,-13,25]},{x:102,y:134,l2:[214,270]}]},
'd-hueftbeuger-stand':{hold:2.2,p:[{o:'h',x:96,y:93,t:3,l:{x:122,y:169},l2:{x:66,y:162},f2:118,a:[3,44,-13,25]},{y:126}]},
'd-katze':{hold:2.2,p:[{o:'h',x:80,y:126,t:86,h:70,l:[180,270],a:{x:127,y:174}},{t:80,h:146,cy:4}]},
'd-kindhaltung':{hold:2.2,p:[{o:'k',x:96,y:172,t:84,h:84,l:[180,270],f:270,a:{x:150,y:174}},{t:98,h:80,l:[114,270],a:[94,92]}]},
'd-knie-brust':{hold:2.2,p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[60,110],a:[60,80],l2:[90,90]},{l:[-4,128],a:[52,40]}]},
'd-knie-brust-beide':{hold:2.2,p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[60,110],a:[60,80]},{l:[-8,126],a:[48,44]}]},
'd-knie-quer':{v:'f',hold:2.2,top:1,nf:1,p:[{y:104,l:[176,180],a:[92,90],l2:[172,180]},{l2:[250,160,0.9,0.9],t:0,h:18}]},
'd-knie-quer-partner':{v:'f',hold:2.2,top:1,nf:1,p:[{y:104,l:[176,180],a:[92,90],l2:[172,180]},{l2:[250,160,0.9,0.9],t:0}]},
'd-laeufer':{hold:2.2,p:[{o:'h',x:84,y:130,t:70,h:58,l:{x:122,y:169},l2:{x:28,y:161},f2:125,a:{x:134,y:174}},{x:72,y:96,t:106,h:110,l2:{x:28,y:162}}]},
'd-lat-partner':{hold:2.2,sc:[['bench',58,106,140],['go','e',-60,4,-4]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[24,-120],a2:[165,120]},{a:[4,-136]}]},
'd-lat-wand':{hold:2.2,bg:[['wall',140]],p:[{o:'h',x:96,y:92,t:6,l:{x:110,y:169},l2:{x:82,y:169},a:[30,330]},{x:104,t:16,a:[24,320]}]},
'd-leiste-seitlage':{v:'f',hold:2.2,p:[{y:158,rot:-88,l:[170,180],h:4,x:96,l2:[178,181],a:[172,176],a2:[6,2]},{l:[64,120,0.9,0.9],a:[120,90]}]},
'd-nacken-seite':{v:'f',hold:2.2,p:[{l:[172,178],a:[172,176],h:0,a2:[172,176]},{h:-22,a2:[36,318,0.9,0.8]}]},
'd-nacken-vorn':{hold:2.2,sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[-3,-17,17,-12]},{t:4,a:[10,-15,26,4],h:52}]},
'd-neunzig':{p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[0,90],l2:[90,90],a:{x:92,y:128}},{l:[0,6]}]},
'd-quad-bank':{hold:2.2,sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:[104,200],l2:{x:142,y:169},a:[100,98]},{l:[150,262],a:[104,110]}]},
'd-quad-bauch-gurt':{hold:2.2,p:[{o:'h',x:92,y:166,t:90,h:66,l:[270,330],a:[80,-60],l2:[270,270]},{l:[284,384],a:[-30,-60]}]},
'd-quad-hoch':{hold:2.2,bg:[['box',16,140,46,38]],p:[{o:'h',x:102,y:88,t:2,l:{x:104,y:169},l2:{x:48,y:132},f2:258,a:[3,44,-13,25]},{x:100,y:98,t:-6,l:{x:106,y:169}}]},
'd-quad-partner':{hold:2.2,p:[{o:'h',x:92,y:166,t:90,h:66,l:[270,300],a:[262,268],l2:[270,270]},{l:[274,392],a:[262,300]}],sc:[['go','a',90,-34,-8]]},
'd-quad-seitlage':{v:'f',hold:2.2,p:[{y:158,rot:-88,l:[176,182],h:4,x:96,l2:[178,181],a:[176,180],a2:[10,4]},{l:[186,172,1,0.3],a:[186,176]}]},
'd-quad-vf':{hold:2.2,p:[{o:'h',x:88,y:128,t:84,h:74,l2:[180,270],l:[200,290],a2:[180,180],a:[250,260]},{y:132,t:78,l:[222,372],a:[256,290]}]},
'd-ruecken-oben':{hold:2.2,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[150,120]},{t:12,a:[90,92],h:34}]},
'd-rumpf-drehen':{v:'f',hold:0.6,p:[{l:[166,178],a:[150,230,0.8,0.8],sh:-12},{sh:12}]},
'd-schmetterling':{v:'f',hold:0.4,nf:1,p:[{y:150,l:[112,238,0.9,0.9],a:[140,196,0.8,0.9]},{a:[120,200,0.8,0.9],ts:0.6,cs:0.7}]},
'd-schmetterling-liegend':{v:'f',hold:2.2,top:1,nf:1,p:[{y:96,l:[164,186],a:[150,160]},{l:[118,238,0.9,0.9]}]},
'd-schulter-partner':{v:'f',hold:2.2,sc:[['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{y:128,l:[160,180,0.2,0.8],a:[92,90]},{a:[92,90,0.8,0.8]}]},
'd-schulter-quer':{v:'f',hold:2.2,p:[{l:[172,178],a:[140,200],a2:[160,70]},{a:[264,268,0.9,0.8],a2:[162,42,0.9,0.9]}]},
'd-schulterheben':{v:'f',p:[{l:[172,178],a:[174,178],sy:-2},{sy:8}]},
'd-seit-stuhl':{v:'f',hold:2.2,sc:[['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{y:128,l:[160,180,0.2,0.8],a:[16,6],a2:[160,185,0.9,0.9]},{t:-20,a:[-4,-26],a2:[150,190,0.9,0.9]}]},
'd-seitlage-lat':{v:'f',hold:2.2,p:[{y:158,rot:-88,l:[180,182],h:4,x:96,l2:[178,181],a:[120,60],a2:[10,4]},{l:[186,186],a:[14,6]}]},
'd-seitneigen':{v:'f',hold:2.2,p:[{l:[166,178],a:[10,4],a2:[150,230,0.8,0.8]},{a:[0,-20],t:-22}]},
'd-seitneigen-sitz':{v:'f',hold:2.2,nf:1,p:[{y:150,l:[112,238,0.9,0.9],a:[30,300],a2:[168,172]},{a:[24,290],a2:[140,160],t:-22}]},
'd-sitz-drehen':{hold:2.2,p:[{o:'h',x:72,y:166,t:0,l:[36,164],a:[130,90],l2:[90,91]},{t:-2,a:[110,60],a2:[226,200]}]},
'd-sitz-fuss-gurt':{hold:2.2,p:[{o:'h',x:72,y:166,t:0,l:[90,91],a:[104,96]},{t:-4,a:[110,92],f:-18}],sc:[['rubber','w','a']]},
'd-sitz-vorbeuge':{hold:2.2,p:[{o:'h',x:72,y:166,t:0,l:[90,91],a:[168,160]},{t:52,a:[106,100],h:60}]},
'd-sitz-vorbeuge-gurt':{hold:2.2,p:[{o:'h',x:72,y:166,t:0,l:[90,91],a:[104,96]},{t:30,a:[100,96],h:28,f:-14}],sc:[['rubber','w','a']]},
'd-sitz-vorbeuge-partner':{hold:2.2,sc:[['go','s',60,-30,-18]],p:[{o:'h',x:72,y:166,t:0,l:[90,91],a:[168,160]},{t:50,a:[106,100],h:56}]},
'd-sitz-wade':{hold:2.2,p:[{o:'h',x:72,y:166,t:0,l:[90,91],a:[168,160]},{t:44,a:{x:146,y:150},h:40,f:-20}]},
'd-skorpion':{v:'f',hold:0.4,top:1,nf:1,p:[{y:100,l:[176,180],a:[92,90]},{l2:[236,150,0.9,0.8]}]},
'd-soleus':{hold:2.2,p:[{o:'h',x:94,y:90,t:4,l:{x:112,y:169},l2:{x:72,y:169},f2:90,a:[3,44,-13,25]},{y:106,t:6}]},
'd-stab-hinten':{hold:2.2,w:'st',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[186,186]},{t:6,a:[250,250]}]},
'd-stab-hoch':{v:'f',hold:2.2,w:'st',bl:6,p:[{l:[172,178],a:[150,150]},{a:[38,36]}]},
'd-stuhl-brust':{hold:2.2,sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:{x:52,y:112}},{x:92,t:-4,a:{x:50,y:112},h:-10}]},
'd-trizeps':{v:'f',hold:2.2,p:[{l:[172,178],a:[40,300],a2:[60,40]},{a:[14,224],a2:[16,96,0.9,0.8]}]},
'd-trizeps-partner':{hold:2.2,sc:[['bench',58,106,140],['go','e',-60,4,-4]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[24,-120],a2:[165,120]},{a:[2,-140]}]},
'd-trizeps-quer':{v:'f',hold:2.2,p:[{l:[172,178],a:[130,240],a2:[150,60]},{a:[262,300,0.9,0.9],a2:[160,40,0.9,0.9]}]},
'd-unterarm':{hold:2.2,p:[{o:'h',x:72,y:128,t:72,h:66,l:[180,270],a:{x:118,y:172}},{x:62,y:132,t:70,l:[170,270]}]},
'd-vorbeuge':{hold:2.2,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[184,176]},{t:140,l:[168,186],a:[176,178],h:156}]},
'd-wade-stufe':{hold:2.2,bg:[['box',112,164,52,14]],p:[{o:'h',x:80,y:90,t:10,l:{x:124,y:155},f:56,l2:{x:76,y:169},f2:90,a:{x:106,y:104}},{x:76,y:94,t:42,f:48,a:{x:116,y:122},h:36}]},
'd-wade-wand':{hold:2.2,bg:[['wall',166]],p:[{o:'h',x:96,y:92,t:12,l:{x:118,y:169},l2:{x:72,y:169},f2:90,a:{x:164,y:58}},{x:108,y:96,t:18,l:{x:130,y:169},l2:{x:58,y:169}}]},
'd-wade-wand-unterarm':{hold:2.2,bg:[['wall',166]],p:[{o:'h',x:96,y:92,t:12,l:{x:118,y:169},l2:{x:72,y:169},f2:90,a:{x:164,y:58}},{x:110,y:98,t:26,l:{x:130,y:169},l2:{x:58,y:169},a:[108,4]}]},
'd-waden-gurt':{hold:2.2,p:[{o:'h',x:88,y:90,t:10,l:{x:118,y:169},l2:{x:82,y:169},a:[140,130]},{x:78,y:98,t:42,a:[136,128],h:36,f:60}],sc:[['rubber','w','a']]},
'd-weltbeste':{hold:2.2,p:[{o:'h',x:84,y:130,t:60,h:46,l:{x:122,y:169},l2:{x:16,y:160},f2:125,a:{x:136,y:172}},{y:134,t:78,h:70,a:[176,96]}]},
'd-wirbelsaeule':{sc:[['bench',58,106,140]],hold:1.5,p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[-3,-17,17,-12]},{t:36,h:64}]},
'dead-bug':{d:[1.2,1,1.2,1],hold:0.2,p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[2,92],a:[0,0],l2:[2,92],a2:[0,0]},{l:[78,84],a2:[-80,-80]},{},{a:[-80,-80],l2:[78,84]}]},
'delfin':{nf:1,bg:[['water',16,74]],cy:0.4,p:[{o:'h',x:96,y:92,t:90,h:86,l:[276,262],l2:[276,262],a:[90,90]},{t:84,l:[266,276],l2:[266,276],a:[180,170]},{a:[262,266]},{t:80,l:[266,276],l2:[266,276],a:[350,40]}]},
'dip-geraet':{w:'st',sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['lev',140,60,'w',0,0]],p:[{o:'h',x:80,y:128,t:6,l:[90,180],a:[16,24,1]},{a:[14,50,0]}]},
'dips-brust':{sc:[['pad',66,98,130,98,6],['line',80,100,80,177],['line',118,100,118,177]],p:[{o:'h',x:94,y:90,t:14,l:[168,262],a:{x:96,y:96}},{y:116,t:32}]},
'dips-ringe':{sc:[['cord','w',96,-20]],p:[{o:'h',x:94,y:90,t:4,l:[168,262],a:{x:96,y:96}},{y:116,t:10}]},
'dips-trizeps':{sc:[['pad',66,98,130,98,6],['line',80,100,80,177],['line',118,100,118,177]],p:[{o:'h',x:94,y:90,t:4,l:[168,262],a:{x:96,y:96}},{y:116,t:10}]},
'drehen-sitz-lh':{v:'f',w:'bb',hf:1,sc:[['pad',78,140,122,140,8],['line',100,144,100,177]],d:[1.1,1.1],p:[{y:128,l:[160,180,0.2,0.8],sh:-14,a:[150,20,0.7,0.9]},{sh:14}]},
'drehen-stehend':{v:'f',w:'mb',d:[1,1],p:[{l:[166,178],a:{x:58,y:64,m:1},t:-3,a2:{x:46,y:64,m:1}},{a:{x:154,y:64,m:1},t:3,a2:{x:142,y:64,m:1}}]},
'ergometer':{bg:[['line',78,116,92,172,6],['line',60,176,160,176,6],['line',140,84,146,172,6],['line',128,84,142,84,5],['pad',66,112,90,112,7],['wheel',102,152,9,3]],cy:0.3,p:[{o:'h',x:80,y:98,t:20,h:8,l:{x:100,y:127},l2:{x:100,y:157},f:90,f2:90,a:{x:130,y:82}},{l:{x:115,y:142},l2:{x:85,y:142}},{l:{x:100,y:157},l2:{x:100,y:127}},{l:{x:85,y:142},l2:{x:115,y:142}}]},
'facepull':{w:'ro',c:[178,20],p:[{o:'h',x:90,y:92,t:-2,l:{x:106,y:169},l2:{x:76,y:167},a:[54,-8,0]},{t:-6,a:[14,-16,-10,4]}]},
'facepull-sitz':{w:'ro',c:[188,90],sc:[['pad',44,152,92,152,8],['line',68,154,68,177],['line',150,126,166,168,6]],p:[{o:'h',x:66,y:136,t:6,h:8,l:{x:138,y:146},f:62,a:[52,14,0]},{t:0,a:[8,4,1]}]},
'fahrrad':{bg:[['wheel',50,148,28],['wheel',158,148,28],['line',50,148,80,112,4],['line',80,112,104,150,4],['line',80,112,140,100,4],['line',104,150,140,100,4],['line',50,148,104,150,4],['line',158,148,138,86,4],['pad',68,110,88,110,6]],cy:0.3,p:[{o:'h',x:80,y:96,t:42,h:24,l:{x:104,y:128},l2:{x:104,y:156},f:90,f2:90,a:{x:140,y:86}},{l:{x:118,y:142},l2:{x:90,y:142}},{l:{x:104,y:156},l2:{x:104,y:128}},{l:{x:90,y:142},l2:{x:118,y:142}}]},
'fahrrad-crunch':{cy:0.5,p:[{o:'h',x:104,y:166,t:-64,h:-44,l:[2,104],l2:[72,80],a:[14,0,26,8]},{l:[36,96],l2:[36,96],a:[-3,-17,17,-12]},{l:[72,80],l2:[2,104],a:[6,-10,22,-2]},{l:[36,96],l2:[36,96],a:[-3,-17,17,-12]}]},
'fallout':{sc:[['cord','w',140,-20]],p:[{o:'t',x:36,y:177,t:30,h:26,l:[210,210],f:118,a:[96,94]},{t:52,h:50,l:[232,232],f:140,a:[48,48]}]},
'fan-bike':{bg:[['wheel',152,138,34],['line',78,116,92,172,6],['line',60,176,150,176,6],['pad',66,112,90,112,7],['wheel',102,152,9,3]],cy:0.3,p:[{o:'h',x:80,y:98,t:10,h:4,l:{x:100,y:127},l2:{x:100,y:157},f:90,f2:90,a:{x:122,y:80},a2:{x:106,y:80}},{l:{x:115,y:142},l2:{x:85,y:142},a:{x:114,y:80},a2:{x:114,y:80}},{l:{x:100,y:157},l2:{x:100,y:127},a:{x:106,y:80},a2:{x:122,y:80}},{l:{x:85,y:142},l2:{x:115,y:142},a:{x:114,y:80},a2:{x:114,y:80}}]},
'farmers-walk':{w:'db',cy:0.3,p:[{o:'h',x:96,y:91,t:2,l:[158,172],l2:[200,216],a:[180,180]},{y:88,l:[178,182],l2:[172,222]},{l:[200,216],l2:[158,172]},{y:88,l:[172,222],l2:[178,182]}]},
'fass':{w:'fass',d:[1,1.2],p:[{o:'a',x:92,y:169,l:[100,194],t:72,a:{x:112,y:146},h:50},{t:-4,l:[178,183],a:[112,80],h:2}]},
'fersen-rutschen':{p:[{o:'s',x:48,y:166,t:-90,h:-90,l:[90,92],a:[92,90],l2:{x:138,y:169}},{l:{x:128,y:169}}]},
'finger-curl':{w:'bs',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,174],hb:182},{hb:120}]},
'flattern':{sc:[['bench',96,180,136]],cy:0.3,p:[{o:'h',x:104,y:124,t:90,h:80,l:[278,276],l2:[262,262],a:{x:160,y:148}},{l:[262,262],l2:[278,276]}]},
'fliegende':{v:'f',top:1,nf:1,w:'dv',sc:[['pad',100,54,100,126,40]],p:[{y:112,l:[172,179],cs:1,a:[92,88,1,0.9]},{a:[90,90,0.2,-0.8]}]},
'fliegende-ein':{v:'f',top:1,nf:1,w:'dv',sc:[['pad',100,54,100,126,40]],p:[{y:112,l:[172,179],cs:1,a:[92,88,1,0.9],a2:[150,178,0.9,0.9]},{a:[90,90,0.3,0.1]}],w2:''},
'fliegende-kabel':{v:'f',top:1,nf:1,w:'',sc:[['pad',100,54,100,126,40]],c:[196,70],c2:[4,70],nt:1,p:[{y:112,l:[172,179],cs:1,a:[92,88,1,0.9]},{a:[90,90,0.2,-0.8]}]},
'fliegende-schraeg':{v:'f',top:1,nf:1,w:'dv',sc:[['pad',100,54,100,126,44]],p:[{y:112,l:[172,179],cs:1,a:[92,88,1,0.9]},{a:[90,90,0.2,-0.8]}]},
'frontheben':{w:'db',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,176]},{a:[90,88]}]},
'frontheben-brust':{w:'bs',sc:[['pad',72,142,122,92,9],['line',96,122,96,177]],p:[{o:'h',x:72,y:118,t:46,h:38,l:{x:40,y:166},f:110,a:[180,180]},{a:[92,90]}]},
'frontheben-kabel':{w:'st',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,176],a2:[3,44,-13,25]},{a:[90,88]}],c:[40,168]},
'frontheben-lh':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,176]},{a:[14,8]}]},
'frontheben-scheibe':{w:'pl',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,176]},{a:[90,88]}]},
'frontheben-schraeg':{w:'db',sc:[['pad',66,142,30,84,9],['pad',68,142,104,142],['line',86,146,86,177],['line',46,116,46,177]],p:[{o:'h',x:84,y:128,t:-34,h:-16,l:[88,180],a:[184,182]},{a:[92,90]}]},
'frontheben-wechsel':{w:'db',d:[1.1,1.1],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[90,88],a2:[180,176]},{a:[180,176],a2:[90,88]}]},
'fuss-kreisen':{cy:0.5,p:[{o:'h',x:96,y:88,t:2,l:[120,178],l2:[179,182],a:[3,44,-13,25],f:70},{f:96},{f:118},{f:96}]},
'fusswechsel':{bg:[['bench',98,170,152]],cy:0.4,p:[{o:'h',x:96,y:80,t:10,l:{x:112,y:143},l2:{x:84,y:169},a:[215,140],a2:[150,70]},{y:66,t:8,l:[140,200],l2:[140,200],a:[185,110],a2:[185,110]},{l:{x:84,y:169},l2:{x:112,y:143},a:[150,70],a2:[215,140]},{y:66,t:8,l:[140,200],l2:[140,200],a:[185,110],a2:[185,110]}]},
'gehen':{cy:0.3,p:[{o:'h',x:96,y:91,t:3,l:[158,172],l2:[200,216],a:[200,172],a2:[160,140]},{y:88,l:[178,182],l2:[172,222],a:[184,176],a2:[178,170]},{l:[200,216],l2:[158,172],a:[160,140],a2:[200,172]},{y:88,l:[172,222],l2:[178,182],a:[178,170],a2:[184,176]}]},
'gehen-laufband':{bg:[['box',30,178,140,8],['line',168,178,158,92,5],['line',146,92,160,92,5]],cy:0.3,p:[{o:'h',x:96,y:91,t:3,l:[158,172],l2:[200,216],a:[200,172],a2:[160,140]},{y:88,l:[178,182],l2:[172,222],a:[184,176],a2:[178,170]},{l:[200,216],l2:[158,172],a:[160,140],a2:[200,172]},{y:88,l:[172,222],l2:[178,182],a:[178,170],a2:[184,176]}]},
'ghr':{sc:[['pad',74,128,92,128,12],['line',80,134,80,177],['line',40,112,40,177],['on','a',0,-10,6],['on','a',-4,10,5]],p:[{o:'k',x:86,y:118,t:8,l:[184,270],a:[14,12,8,26]},{t:88,l:[268,270],h:80}]},
'ghr-boden':{sc:[['on','a',0,-11,6]],p:[{o:'k',x:72,y:171,t:2,l:[180,270],f:180,a:[17,14,10,27]},{t:62,l:[238,270],h:54}]},
'goodmorning':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:76,l:[152,189],h:60}]},
'goodmorning-band':{w:'st',band:'a',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:76,l:[152,189],h:60}]},
'goodmorning-band-hinten':{w:'st',band:[14,160],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:76,l:[152,189],h:60}]},
'goodmorning-gestreckt':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:82,l:[162,184],h:64}]},
'goodmorning-pins':{w:'bb',sc:[['box',118,96,24,82]],p:[{o:'a',x:92,y:169,t:72,l:[152,189],a:[-7,-4,-5,23],h:58},{t:4,l:[177,184],h:4}]},
'goodmorning-sitzend':{w:'bb',sc:[['bench',56,106,140]],p:[{o:'h',x:80,y:128,t:2,l:[90,180],a:[-7,-4,-5,23]},{t:58,h:46}]},
'gorilla':{nf:1,sc:[['bar',108,18,200]],p:[{o:'h',x:102,y:120,t:2,l:[140,200],a:{x:108,y:18}},{x:92,y:82,t:-20,l:[40,150],h:-6}]},
'groiner':{d:[0.5,0.5],p:[{o:'h',x:82,y:134,t:76,h:68,l:[252,253],a:{x:132,y:174}},{x:88,y:126,t:70,h:60,l:{x:112,y:166}}]},
'hacke-lh':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:{x:74,y:96}},{t:28,l:[92,212],a:{x:72,y:150},f:110}]},
'hackgeraet':{bg:[['slope',100,182,150,160]],sc:[['line',40,20,110,172,4],['on','s',-10,4,7],['on','h',-13,0,7]],p:[{o:'h',x:80,y:86,t:-25,l:{x:120,y:158},f:66,a:[9,-3,6,25]},{x:100,y:129}]},
'halo':{v:'f',cy:0.6,w:'k1',hf:0,p:[{l:[172,178],a:{x:106,y:54},a2:{x:94,y:54}},{a:{x:134,y:30},a2:{x:122,y:26}},{a:{x:106,y:2},a2:{x:94,y:2}},{a:{x:78,y:26},a2:{x:66,y:30}}]},
'halo-strecken':{w:'ku',d:[1,1,1.2],hold:0.3,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[17,14,10,27]},{a:[10,232]},{a:[6,4]}]},
'hammer':{w:'hammer',d:[0.4,0.2,1,0.5],p:[{o:'h',x:84,y:94,t:-4,h:0,l:{x:104,y:169},l2:{x:62,y:166},a:[16,-46]},{x:88,t:44,h:36,a:[104,100]}],bg:[['box',152,152,44,26]]},
'hampelmann':{v:'f',cy:0.3,p:[{l:[176,180],a:[170,174]},{l:[154,164],a:[22,10],up:4}]},
'handgelenk-bank':{w:'bs',sc:[['bench',86,142,126]],p:[{o:'k',x:66,y:172,t:30,h:36,l:[180,270],f:270,a:{x:140,y:118},hb:130},{hb:48}]},
'handgelenk-bank-kh':{w:'db',sc:[['bench',86,142,126]],p:[{o:'k',x:66,y:172,t:30,h:36,l:[180,270],f:270,a:{x:140,y:118},hb:130},{hb:48}]},
'handgelenk-drehen':{w:'st',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[176,92],hb:120},{hb:60}]},
'handgelenk-kabel':{w:'st',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:36,l:[90,180],a:{x:118,y:118},h:34,hb:128},{hb:48}],c:[178,168]},
'handgelenk-kh':{w:'db',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:36,l:[90,180],a:{x:118,y:118},h:34,hb:128},{hb:48}]},
'handgelenk-kh-ein':{w:'db',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:36,l:[90,180],a:{x:118,y:118},h:34,a2:[165,150],hb:128},{hb:48}],w2:''},
'handgelenk-lh':{w:'bs',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:36,l:[90,180],a:{x:118,y:118},h:34,hb:128},{hb:48}]},
'handgelenk-lh-oben':{w:'bs',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:36,l:[90,180],a:{x:118,y:118},h:34,hb:140},{hb:60}]},
'handgelenk-ruecken':{w:'bs',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[192,188],hb:180},{hb:250}]},
'handroller':{w:'st',sc:[['hang','w',0,50]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[92,90],hb:110},{hb:70}]},
'handstand':{bg:[['wall',140]],p:[{o:'h',x:110,y:70,t:180,h:180,l:[3,3],f:-60,a:{x:106,y:172}},{y:94}]},
'hang-clean':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[140,192],t:46,a:{x:105,y:120},h:30},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:20,l:[90,213],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'hang-clean-multi':{w:'bs',bg:[['rail',104]],d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[140,192],t:46,a:{x:105,y:120},h:30},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:12,l:[122,203],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'hang-clean-tief':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[125,192],t:58,a:{x:104,y:140},h:40},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:20,l:[90,213],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'hang-snatch':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[140,192],t:46,a:{x:105,y:120},h:30},{y:166,t:-4,l:[180,183],a:{x:107,y:76},h:0,f:104},{t:32,l:[90,213],a:[0,-54,0],h:12},{t:4,l:[178,183],a:[0,-54,0],h:0}]},
'hang-snatch-tief':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[125,192],t:58,a:{x:104,y:140},h:40},{y:166,t:-4,l:[180,183],a:{x:107,y:76},h:0,f:104},{t:32,l:[90,213],a:[0,-54,0],h:12},{t:4,l:[178,183],a:[0,-54,0],h:0}]},
'hanging-pike':{nf:1,sc:[['bar',104,14,214]],p:[{o:'h',x:100,y:114,t:0,l:[178,182],a:{x:104,y:14}},{x:86,y:100,t:-26,l:[24,24],h:-6}]},
'hip-thrust':{w:'bb',sc:[['box',30,126,34,52]],p:[{o:'s',x:58,y:116,t:-48,h:-20,l:{x:140,y:169},a:{x:96,y:132}},{t:-93,h:-62,a:{x:104,y:102}}],wp:['h',13,-2]},
'hip-thrust-ball':{sc:[['ball',46,144,32]],p:[{o:'s',x:58,y:116,t:-52,h:-30,l:{x:140,y:169},a:[14,12,8,26]},{t:-93,h:-70}]},
'hocke':{p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[184,176]},{t:38,l:[90,213],a:[95,88]}]},
'hocke-band':{band:'a',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[9,-3,6,25]},{t:32,l:[90,213]}]},
'hocke-breit':{v:'f',w:'bb',hf:1,p:[{l:[159,159],a:[150,20,0.7,0.9]},{l:[103,182,0.8,1],ts:0.8}]},
'hocke-frank':{w:'bb',wp:['s',11,-3],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[95,90]},{t:18,l:[90,213]}]},
'hocke-front':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,-2,25,3]},{t:20,l:[90,213]}]},
'hocke-front-kasten':{w:'bb',sc:[['box',38,146,36,32]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,-2,25,3]},{t:20,l:[90,213]}]},
'hocke-goblet':{w:'ku',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[17,14,10,27]},{t:26,l:[90,213]}]},
'hocke-gurt':{sc:[['box',66,178,22,14],['box',100,178,22,14],['hang','h',6,46]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[14,12,8,26]},{t:30,l:[90,213]}]},
'hocke-halb':{p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[184,176]},{t:34,l:[118,205],a:[95,88]}]},
'hocke-kasten':{w:'bb',sc:[['box',38,146,36,32]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:41,l:[90,213]}]},
'hocke-kasten-band':{w:'bb',band:[97,178],sc:[['box',38,146,36,32]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:41,l:[90,213]}]},
'hocke-kasten-entlastet':{w:'bb',band:[97,-22],sc:[['box',38,146,36,32]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:41,l:[90,213]}]},
'hocke-kb-front':{w:'ku',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[9,-3,6,25]},{t:24,l:[90,213]}]},
'hocke-kh':{w:'db',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,180]},{t:36,l:[90,213]}]},
'hocke-kh-kasten':{w:'db',sc:[['box',38,146,36,32]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,180]},{t:36,l:[90,213]}]},
'hocke-lh':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:41,l:[90,213]}]},
'hocke-lh-band':{w:'bb',band:[97,178],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:41,l:[90,213]}]},
'hocke-lh-entlastet':{w:'bb',band:[97,-22],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:41,l:[90,213]}]},
'hocke-maschine':{sc:[['lev',20,40,'s',-3,-8]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,-4,20,14]},{t:24,l:[90,213]}]},
'hocke-multipresse':{w:'bs',bg:[['rail',97]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:41,l:[90,213]}]},
'hocke-plie':{v:'f',w:'k1',p:[{l:[159,159],a:[197,188]},{l:[103,182,0.8,1],ts:0.8}]},
'hocke-ueberkopf':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[2,2]},{t:32,l:[90,213]}]},
'hocke-ueberkopf-kb':{w:'ku',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[2,2],a2:[200,170]},{t:28,l:[90,213],a2:[110,60]}]},
'hocke-zercher':{w:'bb',wp:['s',17,24],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[14,3,15,26]},{t:20,l:[90,213]}]},
'hocksprung':{d:[0.3,0.1,0.3,0.3],p:[{o:'a',x:92,y:169,t:30,l:[116,204],a:[215,200]},{o:'h',x:96,y:62,t:12,l:[52,176],a:[110,100]}]},
'holzhacker':{v:'f',c:[190,0],cm:1,p:[{l:[162,178],a:{x:134,y:14,m:1},t:6,a2:{x:122,y:14,m:1}},{a:{x:84,y:88,m:1},t:-8,a2:{x:72,y:88,m:1}}]},
'holzheber':{v:'f',c:[190,168],cm:1,p:[{l:[162,178],a:{x:130,y:88,m:1},t:8,a2:{x:118,y:88,m:1}},{a:{x:78,y:14,m:1},t:-6,a2:{x:66,y:14,m:1}}]},
'hueftbeuger-band':{sc:[['rubber','a',[22,162]]],p:[{o:'h',x:100,y:88,t:2,l:[196,204],l2:[178,183],a:[3,44,-13,25]},{l:[92,170]}]},
'huefte-kreisen':{v:'f',cy:0.6,p:[{l:[170,180,0.4,1],l2:[178,180],a:[150,230,0.8,0.8]},{l:[112,178,0.8,1]},{l:[135,178,0.9,1]}]},
'hueftkreisen-vf':{p:[{o:'h',x:88,y:128,t:84,h:78,l:[180,270],a:[180,180],l2:[180,270]},{l:[222,290]}]},
'huerdensprung':{sc:[['cone',98,26]],d:[0.3,0.3,0.3],hold:0.1,p:[{o:'h',x:46,y:104,t:32,l:{x:42,y:169},a:[220,205]},{x:96,y:62,t:16,l:[84,190],a:[80,60]},{x:150,t:30,l:{x:154,y:169},a:[130,110]}]},
'huetchen-ein':{sc:[['cone',98,18]],d:[0.3,0.3,0.3],hold:0.1,p:[{o:'h',x:46,y:98,t:20,l:{x:46,y:169},l2:[150,240],a:[220,150],a2:[150,90]},{x:96,y:70,t:14,l:[110,195],l2:[150,230],a:[120,60],a2:[200,140]},{x:150,l:{x:152,y:169},a:[200,140]}]},
'hyperext':{sc:[['pad',92,122,112,100,10],['line',104,118,104,177],['line',40,176,104,122,4],['on','a',8,-10,5]],p:[{o:'h',x:98,y:102,t:128,h:120,l:[216,216],a:[14,12,8,26]},{t:38,h:30}]},
'hyperext-ball':{w:'pl',sc:[['ball',88,148,30]],p:[{o:'h',x:84,y:110,t:118,h:110,l:{x:22,y:164},f:170,a:[10,14,-4,26]},{t:64,h:56}]},
'hyperext-bank':{sc:[['bench',14,86,118],['on','a',2,-10,6]],p:[{o:'h',x:88,y:106,t:146,h:138,l:[270,270],a:[14,12,8,26]},{t:88,h:80}]},
'inchworm':{d:[1.2,1.2,1.4],hold:0.3,p:[{o:'a',x:60,y:169,t:150,h:160,l:[168,188],a:{x:92,y:172}},{o:'h',x:86,y:118,t:104,h:100,l:{x:44,y:164},a:{x:142,y:172}},{o:'t',x:36,y:177,t:73,h:66,l:[253,253],f:166,a:{x:160,y:174}}]},
'inverted':{sc:[['bar',62,78]],p:[{o:'h',x:112,y:142,t:-74,h:-64,l:{x:188,y:167},f:20,a:{x:62,y:78}},{x:110,y:120,t:-60,h:-54}]},
'inverted-schlinge':{sc:[['cord','w',66,-20]],p:[{o:'h',x:112,y:138,t:-70,h:-60,l:{x:188,y:167},f:20,a:{x:72,y:72}},{x:110,y:116,t:-56,h:-50,a:{x:76,y:78}}]},
'iron-cross':{v:'f',w:'db',d:[1,1],p:[{l:[172,178],a:[88,95,0.3,0.3]},{a:[93,90]}]},
'iron-cross-kabel':{v:'f',c:[190,16],c2:[10,16],p:[{l:[170,178],a:[84,80]},{a:[160,164]}]},
'jefferson':{v:'f',w:'bb',p:[{l:[159,159],a:[176,180],ts:0.9},{l:[103,182,0.8,1],a:[172,180],ts:0.7}]},
'jerk-balance':{w:'bb',d:[0.5,0.3,0.9],hold:0.3,p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[10,-2,25,3],h:0},{t:4,l:[150,196]},{o:'h',x:96,y:110,t:2,l:{x:120,y:169},l2:{x:66,y:161},f2:125,a:[0,-54,0]}]},
'jerk-dip':{w:'bb',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[10,-2,25,3],h:0},{t:4,l:[140,199]}]},
'judo-wurf':{v:'f',c:[190,140],cm:1,p:[{l:[162,178],a:{x:132,y:72,m:1},t:6,a2:{x:120,y:72,m:1}},{a:{x:82,y:88,m:1},t:-12,a2:{x:70,y:88,m:1}}]},
'kabel-bank':{w:'',c:[30,168],sc:[['bench',34,116,140]],nt:1,p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[12,-16,1]},{a:[3,-54,0]}]},
'kabel-brust-stehend':{c:[16,70],p:[{o:'h',x:96,y:92,t:10,l:{x:118,y:169},l2:{x:72,y:166},a:[12,14,1]},{a:[54,8,0]}]},
'kabel-druecken':{v:'f',w:'',c:[170,168],c2:[30,168],p:[{l:[172,178],a:[130,8]},{a:[12,-2]}]},
'kabel-druecken-sitz':{v:'f',c:[170,168],c2:[30,168],sc:[['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{l:[160,180,0.2,0.8],a:[130,8],y:128},{a:[12,-2]}]},
'kabel-druecken-wechsel':{v:'f',c:[170,168],c2:[30,168],p:[{l:[172,178],a:[12,-2],a2:[130,8]},{a:[130,8],a2:[12,-2]}]},
'kabel-kickback':{cp:'a',c:[170,160],p:[{o:'h',x:96,y:88,t:16,l:[172,178],l2:[178,182],a:{x:150,y:60}},{t:26,l:[214,218]}]},
'kabelcrunch':{w:'ro',c:[142,4],p:[{o:'k',x:78,y:172,t:12,h:6,l:[184,270],f:270,a:[12,-14,24,6]},{t:84,h:100,l:[196,270]}]},
'kabelcrunch-sitz':{w:'ro',c:[40,4],sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:-4,l:[90,180],a:[2,-18,20,-6]},{t:46,h:60}]},
'kabelcrunch-stehend':{w:'ro',c:[142,2],p:[{o:'a',x:92,y:169,t:10,l:[172,186],a:[12,-14,24,6]},{t:66,l:[164,188],h:84}]},
'kabelrudern':{w:'st',c:[188,116],sc:[['pad',44,152,92,152,8],['line',68,154,68,177],['line',150,126,166,168,6]],p:[{o:'h',x:66,y:136,t:16,h:8,l:{x:138,y:146},f:62,a:[52,14,0]},{t:-4,h:0,a:[12,32,1]}]},
'kabelrudern-ein':{w:'st',c:[188,116],sc:[['pad',44,152,92,152,8],['line',68,154,68,177],['line',150,126,166,168,6]],p:[{o:'h',x:66,y:136,t:16,h:8,l:{x:138,y:146},f:62,a:[52,14,0],a2:[150,120]},{t:-4,h:0,a:[12,32,1]}]},
'kabelrudern-hoch':{w:'st',c:[188,60],sc:[['pad',44,152,92,152,8],['line',68,154,68,177],['line',150,126,166,168,6]],p:[{o:'h',x:66,y:136,t:16,h:8,l:{x:138,y:146},f:62,a:[54,-6,0]},{t:-4,h:0,a:[14,22,1]}]},
'kabelrudern-seil-hals':{w:'ro',c:[188,116],sc:[['pad',44,152,92,152,8],['line',68,154,68,177],['line',150,126,166,168,6]],p:[{o:'h',x:66,y:136,t:4,h:8,l:{x:138,y:146},f:62,a:[52,14,0]},{a:[10,-4,1]}]},
'kasten-abdruck':{sc:[['box',96,146,50,32]],d:[0.3,0.1,0.5,0.3],p:[{o:'h',x:86,y:96,t:18,l:{x:116,y:137},l2:{x:76,y:168},f:90,a:[215,140],a2:[150,80]},{x:112,y:46,t:3,l:[174,186],l2:[110,186],f:130,a:[130,40],a2:[205,150]}]},
'kasten-seit':{v:'f',sc:[['box',76,146,48,32]],d:[0.3,0.3],p:[{x:76,y:88,l:{x:92,y:137},l2:{x:52,y:169},a:[140,80],a2:[140,80]},{x:124,l:{x:148,y:169},l2:{x:108,y:137}}]},
'kasten-seitsprung':{v:'f',sc:[['box',104,140,60,38]],d:[0.3,0.3,0.8],hold:0.1,p:[{x:58,l:[150,196,0.7,1],ts:0.9,a:[150,190]},{x:96,y:52,l:[130,210,0.8,0.9],a:[60,30]},{x:134,y:72,l:{x:146,y:131},l2:{x:122,y:131},a:[120,60]}],p0:1},
'kastensprung':{sc:[['box',116,138,60,40]],d:[0.3,0.3,0.8,1],hold:0.1,p:[{o:'h',x:70,y:112,t:40,l:{x:72,y:169},a:[225,210]},{x:104,y:52,t:14,l:[88,196],a:[60,40]},{x:140,y:88,t:34,l:{x:142,y:129},a:[110,90],f:90},{x:140,y:47,t:3,l:[178,182],a:[180,172],f:90}]},
'kastensprung-sitz':{sc:[['box',116,138,60,40],['bench',34,78,142]],d:[0.3,0.3,0.8,1],hold:0.1,p:[{o:'h',x:58,y:130,t:18,l:{x:84,y:169},a:[180,178]},{x:104,y:56,t:14,l:[88,196],a:[180,176]},{x:140,y:88,t:30,l:{x:142,y:129},a:[176,174],f:90},{x:140,y:47,t:3,l:[178,182],f:90}],w:'db'},
'kb-clean':{w:'kb',d:[0.5,0.3,1,0.4],p:[{o:'a',x:92,y:169,l:[105,196],t:62,a:{x:96,y:150},h:50,a2:[172,160]},{t:2,l:[178,183],a:[9,-3,6,25],h:0}]},
'kb-clean-jerk':{w:'kb',w2:'',d:[0.5,0.4,0.3,0.8,1],hold:0.3,p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122},a2:[172,160]},{t:2,l:[178,183],a:[9,-3,6,25],h:0},{t:4,l:[150,196],a:[9,-3,6,25],h:0},{t:6,l:[145,198],a:[2,-53,0],h:6},{t:2,l:[178,183],a:[2,-53,0],h:0}]},
'kb-clean-zwei':{w:'kb',d:[0.5,0.3,1,0.4],p:[{o:'a',x:92,y:169,l:[105,196],t:62,a:{x:96,y:150},h:50},{t:2,l:[178,183],a:[9,-3,6,25],h:0}]},
'kb-druecken':{v:'f',w:'ku',p:[{l:[172,178],a:[130,8]},{a:[12,-2]}]},
'kb-druecken-ein':{v:'f',w:'ku',w2:'',p:[{l:[172,178],a:[130,8],a2:[150,230,0.8,0.8]},{a:[12,-2]}]},
'kb-druecken-sitz':{v:'f',w:'ku',sc:[['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{l:[160,180,0.2,0.8],a:[130,8],y:128},{a:[12,-2]}]},
'kb-druecken-wechsel':{v:'f',w:'ku',p:[{l:[172,178],a:[12,-2],a2:[130,8]},{a:[130,8],a2:[12,-2]}]},
'kb-durchreichen':{v:'f',w:'kb',w2:'',cy:0.7,p:[{l:[120,178,0.6,1],ts:0.6,cs:0.8,a:[176,186],a2:[176,186]},{a:[130,160]},{a:[196,196]}]},
'kb-hang-clean':{w:'kb',d:[0.5,0.3,0.8,0.3],p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122}},{t:2,l:[178,183],a:[9,-3,6,25],h:0}]},
'kb-hang-clean-wechsel':{w:'kb',d:[0.5,0.3,0.8,0.3],p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122},a2:[9,-3,6,25]},{t:2,l:[178,183],a:[9,-3,6,25],h:0,a2:[180,178]}]},
'kb-jerk':{w:'ku',w2:'',d:[0.4,0.3,0.8,1],hold:0.3,p:[{o:'a',x:92,y:169,t:2,l:[178,183],a:[9,-3,6,25],h:0,a2:[172,160]},{t:4,l:[150,196]},{t:6,l:[145,198],a:[2,-53,0],h:6},{a:[2,-53,0]}]},
'kb-jerk-zwei':{w:'ku',d:[0.4,0.3,0.8,1],hold:0.3,p:[{o:'a',x:92,y:169,t:2,l:[178,183],a:[9,-3,6,25],h:0},{t:4,l:[150,196]},{t:6,l:[145,198],a:[2,-53,0],h:6},{a:[2,-53,0]}]},
'kb-push-press':{w:'ku',w2:'',d:[0.4,0.3,1],hold:0.3,p:[{o:'a',x:92,y:169,t:2,l:[178,183],a:[9,-3,6,25],h:0,a2:[172,160]},{t:4,l:[150,196]},{a:[2,-53,0]}]},
'kb-push-press-zwei':{w:'ku',d:[0.4,0.3,1],hold:0.3,p:[{o:'a',x:92,y:169,t:2,l:[178,183],a:[9,-3,6,25],h:0},{t:4,l:[150,196]},{a:[2,-53,0]}]},
'kb-snatch':{w:'kb',w2:'',d:[0.6,0.3,1,0.3],p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122},a2:[172,160]},{t:2,l:[178,183],a:[2,-53,0],h:0}]},
'kb-snatch-zwei':{w:'kb',d:[0.6,0.3,1,0.3],p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122}},{t:2,l:[178,183],a:[2,-53,0],h:0}]},
'kb-split-jerk':{w:'ku',w2:'',d:[0.4,0.3,0.9,1],hold:0.3,p:[{o:'a',x:92,y:169,t:2,l:[178,183],a:[9,-3,6,25],h:0,a2:[172,160]},{t:4,l:[150,196]},{o:'h',x:96,y:108,t:4,l:{x:124,y:169},l2:{x:62,y:161},f2:125,a:[2,-53,0]},{a:[2,-53,0]}]},
'kb-split-snatch':{w:'kb',w2:'',d:[0.5,0.8,1],hold:0.3,p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122},a2:[172,160]},{o:'h',x:96,y:116,t:4,l:{x:124,y:169},l2:{x:62,y:161},f2:125,h:0,a:[2,-53,0]},{t:2,l:[178,183],a:[2,-53,0],h:0}]},
'kh-clean':{w:'db',d:[0.5,0.3,1,0.4],p:[{o:'a',x:92,y:169,l:[115,194],t:58,a:{x:100,y:140},h:50},{t:2,l:[178,183],a:[9,-3,6,25],h:0}]},
'kh-druecken':{v:'f',w:'db',p:[{l:[172,178],a:[130,8]},{a:[12,-2]}]},
'kh-druecken-ein':{v:'f',w:'db',w2:'',p:[{l:[172,178],a:[130,8],a2:[150,230,0.8,0.8]},{a:[12,-2]}]},
'kh-druecken-neutral':{w:'dv',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[14,2,1],h:0},{a:[2,-53,0]}]},
'kh-druecken-sitz':{v:'f',w:'db',sc:[['pad',100,62,100,120,34],['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{l:[160,180,0.2,0.8],a:[130,8],y:128},{a:[12,-2]}]},
'kh-druecken-wechsel':{v:'f',w:'db',d:[1.1,1.1],p:[{l:[172,178],a:[12,-2],a2:[130,8]},{a:[130,8],a2:[12,-2]}]},
'kh-saege':{v:'f',w:'db',p:[{l:[172,178],a:[12,-2],a2:[130,8],t:-9},{a:[130,8],a2:[12,-2],t:9}]},
'kickback':{p:[{o:'h',x:88,y:128,t:84,h:78,l:[180,270],a:[180,180],l2:[180,270]},{l:[272,360]}]},
'klappmesser':{p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[90,90],a:[-88,-88]},{t:-44,h:-26,l:[38,40],a:[48,46]}]},
'klimmzug':{v:'f',nf:1,sc:[['line',30,20,170,20,5],['line',34,20,34,190,4],['line',166,20,166,190,4]],p:[{y:122,l:[172,182,1,0.6],a:{x:134,y:20}},{y:80}]},
'klimmzug-band':{v:'f',nf:1,sc:[['line',30,20,170,20,5],['line',34,20,34,190,4],['line',166,20,166,190,4],['rubber','k',[100,20]],['rubber','k2',[100,20]]],p:[{y:122,l:[172,182,1,0.6],a:{x:134,y:20}},{y:80}],bg:[]},
'klimmzug-gewicht':{v:'f',nf:1,sc:[['line',30,20,170,20,5],['line',34,20,34,190,4],['line',166,20,166,190,4],['hang','h',0,46]],p:[{y:122,l:[172,182,1,0.6],a:{x:134,y:20}},{y:80}]},
'klimmzug-seite':{v:'f',nf:1,sc:[['line',30,20,170,20,5],['line',34,20,34,190,4],['line',166,20,166,190,4]],p:[{y:118,l:[172,182,1,0.6],a:{x:142,y:20},a2:{x:58,y:20}},{x:116,t:6,y:82},{},{x:84,t:-6,y:82}],d:[1.1,1.3,1.1,1.3]},
'klimmzug-weit':{v:'f',nf:1,sc:[['line',30,20,170,20,5],['line',34,20,34,190,4],['line',166,20,166,190,4]],p:[{y:116,l:[172,182,1,0.6],a:{x:146,y:20}},{y:82}]},
'knie-heran':{p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[84,92],a:{x:113,y:172}},{l:[8,104]}]},
'knie-heran-bank':{sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:[92,92],a:[94,92]},{l:[8,104]}]},
'knie-heran-boden':{p:[{o:'h',x:88,y:166,t:-46,h:-20,l:[82,84],a:{x:36,y:172}},{t:-26,h:-6,l:[26,126]}]},
'knie-heran-sitz':{sc:[['bench',58,106,140]],p:[{o:'h',x:88,y:128,t:-30,l:[82,84],a:{x:70,y:138},h:-8},{t:-16,l:[30,128]}]},
'knie-kreisen':{cy:0.6,p:[{o:'a',x:92,y:169,t:46,l:[140,200],a:{x:112,y:124}},{l:[150,196]},{l:[134,204]}]},
'knieheben-haengend':{nf:1,sc:[['bar',104,14,214]],d:[1,0.8,1,0.8],p:[{o:'h',x:100,y:114,t:0,l:[178,186],l2:[178,186],a:{x:104,y:14}},{l:[70,176]},{},{l2:[70,176]}]},
'knieheben-stuetz':{nf:1,sc:[['pad',78,48,78,104,9],['pad',92,82,126,82,7],['line',76,104,76,196,5]],p:[{o:'h',x:92,y:102,t:0,l:[176,184],a:[170,92]},{l:[74,168]}]},
'kniehub':{cy:0.2,p:[{o:'h',x:96,y:84,t:3,l:[84,178],l2:[184,186],a:[215,120],a2:[130,45]},{y:88,l:[170,188],l2:[168,285],a:[185,95],a2:[178,80]},{l:[184,186],l2:[84,178],a:[130,45],a2:[215,120]},{y:88,l:[168,285],l2:[170,188],a:[178,80],a2:[185,95]}]},
'knien-hocke':{w:'bb',p:[{o:'k',x:86,y:172,t:4,l:[178,270],f:270,a:[-7,-4,-5,23]},{t:40,l:[226,270]}]},
'knien-sprung':{w:'bb',d:[0.4,0.2,0.5,0.5],p:[{o:'h',x:60,y:140,t:36,l:{x:48,y:172,s:-1},f:270,a:[-7,-4,-5,23]},{x:80,y:118,t:32,l:{x:92,y:169}}]},
'koerper-rudern-hoch':{sc:[['bar',66,60],['box',184,134,34,44]],p:[{o:'h',x:114,y:120,t:-88,h:-70,l:[84,86],a:{x:66,y:60}},{y:92}]},
'konzentration':{w:'db',w2:'',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:46,l:[90,180],a:[172,176],h:42,l2:[84,176],a2:[150,130]},{a:[172,40]}]},
'konzentration-lh':{w:'bs',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:46,l:[90,180],a:[172,176],h:42},{a:[172,40]}]},
'konzentration-stehend':{w:'db',w2:'',p:[{o:'a',x:92,y:169,t:62,l:[152,192],a:[180,180],h:54,a2:[170,160]},{a:[180,50]}]},
'kraulen':{nf:1,bg:[['water',16,74]],cy:0.4,p:[{o:'h',x:96,y:92,t:90,h:86,l:[272,266],l2:[264,274],a:[90,90],a2:[250,262]},{l:[264,274],l2:[272,266],a:[180,172],a2:[330,60]},{a:[250,262],a2:[90,90]},{l:[264,274],l2:[272,266],a:[330,60],a2:[180,172]}]},
'kreuzheben':{w:'bb',p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{t:3,l:[178,183],a:{x:104,y:94},h:2}]},
'kreuzheben-band':{w:'bb',band:[102,178],p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{t:3,l:[178,183],a:{x:104,y:94},h:2}]},
'kreuzheben-defizit':{w:'bb',bg:[['box',66,178,52,12]],p:[{o:'a',x:92,y:169,l:[97,196],t:72,a:{x:102,y:165},h:50},{t:3,l:[178,183],a:{x:104,y:94},h:2}]},
'kreuzheben-einarmig':{v:'f',w:'db',w2:'',p:[{l:[120,178,0.6,1],ts:0.6,cs:0.8,a:[172,178],a2:[140,200,0.8,0.8]},{l:[174,178],a:[172,178],a2:[165,172]}],p0:1},
'kreuzheben-entlastet':{w:'bb',band:[102,-20],p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{t:3,l:[178,183],a:{x:104,y:94},h:2}]},
'kreuzheben-geraet':{w:'st',sc:[['lev',22,150,'w',0,0]],p:[{o:'a',x:92,y:169,l:[97,200],t:50,a:{x:93,y:155},h:50},{t:3,l:[178,183],a:{x:95,y:94},h:2}]},
'kreuzheben-kabel':{w:'st',c:[150,172],p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{t:3,l:[178,183],a:{x:104,y:94},h:2}]},
'landmine-180':{v:'f',w:'bs',bl:0,d:[0.9,0.9,0.9],p:[{l:[162,178],a:{x:78,y:86,m:1},t:-4,a2:{x:66,y:86,m:1}},{l:[162,178],a:{x:106,y:26,m:1},a2:{x:94,y:26,m:1}},{l:[162,178],a:{x:134,y:86,m:1},t:4,a2:{x:122,y:86,m:1}}],sc:[['line',100,176,100,176,6]],p0:1},
'landmine-druecken':{w:'bs',sc:[['lev',186,170,'w',0,0]],p:[{o:'a',x:92,y:169,t:10,l:[177,184],a:[16,2,1]},{t:14,a:[40,42]}]},
'latzug':{v:'f',hf:0,sc:[['pad',80,142,120,142,8],['line',100,144,100,177]],c:[100,-14],cm:1,w:'st',bl:8,p:[{y:128,l:[160,180,0.2,0.8],a:[34,-42,1]},{a:[32,-6,1]}],nt:1},
'latzug-ein':{w:'st',c:[104,-10],sc:[['bench',58,106,140],['pad',112,108,132,108,8],['line',134,110,134,177]],p:[{o:'h',x:80,y:128,t:-6,l:[90,180],a:[16,-52,0],h:-4,a2:[170,110]},{t:-16,a:[18,4,1],h:-8}]},
'latzug-eng':{w:'st',c:[104,-10],sc:[['bench',58,106,140],['pad',112,108,132,108,8],['line',134,110,134,177]],p:[{o:'h',x:80,y:128,t:-6,l:[90,180],a:[16,-52,0],h:-4},{t:-16,a:[18,4,1],h:-8}]},
'latzug-nacken':{v:'f',hf:0,sc:[['pad',80,142,120,142,8],['line',100,144,100,177]],c:[100,-14],cm:1,w:'st',bl:8,p:[{y:128,l:[160,180,0.2,0.8],a:[38,-38,1]},{a:[34,-10,1]}],nt:1},
'latzug-unter':{v:'f',hf:0,sc:[['pad',80,142,120,142,8],['line',100,144,100,177]],c:[100,-14],cm:1,w:'st',bl:10,p:[{y:128,l:[160,180,0.2,0.8],a:[2,-52,1]},{a:[4,2,1]}],nt:1},
'laufen':{cy:0.2,p:[{o:'h',x:96,y:84,t:8,l:[112,205],l2:[206,255],a:[215,120],a2:[130,45]},{y:88,l:[170,188],l2:[168,285],a:[185,95],a2:[178,80]},{l:[206,255],l2:[112,205],a:[130,45],a2:[215,120]},{y:88,l:[168,285],l2:[170,188],a:[178,80],a2:[185,95]}]},
'laufen-laufband':{bg:[['box',30,178,140,8],['line',168,178,158,92,5],['line',146,92,160,92,5]],cy:0.2,p:[{o:'h',x:96,y:84,t:8,l:[112,205],l2:[206,255],a:[215,120],a2:[130,45]},{y:88,l:[170,188],l2:[168,285],a:[185,95],a2:[178,80]},{l:[206,255],l2:[112,205],a:[130,45],a2:[215,120]},{y:88,l:[168,285],l2:[170,188],a:[178,80],a2:[185,95]}]},
'lenkrad':{v:'f',w:'pl',d:[0.8,1,0.8],p:[{l:[172,178],a:{x:112,y:66},a2:{x:88,y:66}},{a:{x:104,y:78,s:1},a2:{x:96,y:54}},{a:{x:104,y:54},a2:{x:96,y:78}}]},
'liegekniebeuge':{sc:[['pad',20,142,118,142],['line',30,148,30,176],['line',108,148,108,176],['line',166,90,166,176,6],['on','s',-7,-4,7]],p:[{o:'h',x:108,y:126,t:-90,h:-90,l:{x:156,y:118},a:[9,-3,6,25],f:0},{x:80}]},
'liegerad':{bg:[['pad',44,96,56,146,8],['pad',56,150,84,150,8],['line',40,176,170,176,6],['line',146,110,150,176,5],['wheel',146,140,9,3]],cy:0.3,p:[{o:'h',x:72,y:136,t:-14,h:-4,l:{x:144,y:118},l2:{x:144,y:146},f:60,f2:60,a:{x:88,y:140}},{l:{x:158,y:132},l2:{x:130,y:132}},{l:{x:144,y:146},l2:{x:144,y:118}},{l:{x:130,y:132},l2:{x:158,y:132}}]},
'liegestuetz':{p:[{o:'t',x:22,y:177,t:73,h:66,l:[253,253],f:166,a:{x:150,y:174}},{t:87,h:80,l:[267,267]}]},
'liegestuetz-ball':{sc:[['ball',34,150,27]],p:[{o:'h',x:88,y:126,t:88,h:80,l:[272,271],f:262,a:{x:150,y:174}},{x:87,y:140,t:96,h:88,l:[278,276]}]},
'liegestuetz-drehen':{d:[1,1,1.2],hold:0.3,p:[{o:'t',x:22,y:177,t:73,h:66,l:[253,253],f:166,a:{x:150,y:174}},{t:87,h:80,l:[267,267]},{a2:[10,6]}]},
'liegestuetz-ein':{p:[{o:'t',x:22,y:177,t:73,h:66,l:[253,253],f:166,a:{x:150,y:174},a2:[250,258]},{t:87,h:80,l:[267,267]}]},
'liegestuetz-eng':{p:[{o:'t',x:22,y:177,t:73,h:66,l:[253,253],f:166,a:{x:144,y:174}},{t:87,h:80,l:[267,267]}]},
'liegestuetz-eng-kh':{sc:[['roll',144,172,5]],p:[{o:'t',x:22,y:177,t:70,h:64,l:[250,250],f:166,a:{x:144,y:166}},{t:87,h:80,l:[267,267]}]},
'liegestuetz-erhoeht':{sc:[['box',132,132,44,46]],p:[{o:'t',x:22,y:177,t:53,h:46,l:[233,233],f:146,a:{x:142,y:128}},{t:67,h:60,l:[247,247]}]},
'liegestuetz-erhoeht-eng':{sc:[['box',132,132,44,46]],p:[{o:'t',x:22,y:177,t:53,h:46,l:[233,233],f:146,a:{x:138,y:128}},{t:67,h:60,l:[247,247]}]},
'liegestuetz-fuss-hoch':{bg:[['box',6,136,38,42]],p:[{o:'t',x:22,y:135,t:92,h:84,l:[272,272],f:178,a:{x:150,y:174}},{t:106,h:98,l:[286,286]}]},
'liegestuetz-plyo':{d:[0.8,0.3,0.3],hold:0.1,p:[{o:'t',x:22,y:177,t:73,h:66,l:[253,253],f:166,a:{x:150,y:174}},{t:87,h:80,l:[267,267]},{t:66,h:58,l:[249,251],a:[176,170]}]},
'liegestuetz-schlinge':{sc:[['cord','w',128,-10]],p:[{o:'t',x:22,y:177,t:56,h:50,l:[236,236],f:150,a:{x:146,y:140}},{t:68,h:60,l:[248,248]}]},
'liegestuetz-variation':{d:[1,1,1,1],p:[{o:'t',x:22,y:177,t:73,h:66,l:[253,253],f:166,a:{x:158,y:174}},{t:87,h:80,l:[267,267]},{a:{x:142,y:174}},{t:87,h:80,l:[267,267],a:{x:142,y:174}}]},
'liegestuetz-verlagern':{v:'f',p:[{y:150,ts:0.5,cs:0.3,l:[170,172,0.2,0.2],a:{x:150,y:174},a2:{x:50,y:174}},{x:120,y:160,l:[170,172,0.1,0.1]}]},
'log-lift':{w:'bs',d:[0.9,0.8,0.5,1.2],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{t:30,l:[100,205],a:[100,70],h:6},{t:4,l:[150,196],a:[16,8,10,28],h:0},{t:3,l:[178,183],a:[0,-54,0],h:0}]},
'military':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[12,4,1],h:0},{a:[2,-53,0]}]},
'military-nacken':{w:'bb',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-8,-6,1],h:0},{a:[-1,-53,0]}]},
'military-sitz':{w:'bb',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[12,4,1],h:0},{a:[2,-53,0]}]},
'muscleup':{nf:1,sc:[['bar',108,40,214]],d:[1,0.8,1.4],hold:0.3,p:[{o:'h',x:102,y:142,t:2,l:[168,206],a:{x:108,y:40,m:1}},{x:88,y:98,t:20,l:[150,190]},{x:96,y:36,t:12,l:[176,200]}]},
'nacken-bauch':{sc:[['bench',20,112,136],['disc','c',-4,-12,10]],p:[{o:'h',x:66,y:124,t:90,h:128,l:[270,272],a:[200,90]},{h:78}]},
'nacken-geschirr':{sc:[['bench',58,106,140],['hang','c',6,42]],p:[{o:'h',x:80,y:128,t:42,l:[90,180],a:{x:112,y:122},h:84},{h:28}]},
'nacken-ruecken':{sc:[['bench',60,140,136],['disc','c',-2,-12,10]],p:[{o:'h',x:116,y:124,t:-90,h:-120,l:{x:150,y:169},a:[120,20]},{h:-62}]},
'nacken-seite':{v:'f',hold:2,p:[{l:[172,178],a:[30,300],h:0},{h:4}]},
'nacken-vorn':{sc:[['bench',58,106,140]],hold:2,p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[16,-22,20,4],h:0},{h:6}]},
'negativ':{w:'bb',sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[4,-53,0]},{a:[14,-14,1]}]},
'negativ-geraet':{w:'st',sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['lev',38,40,'w',0,0]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[12,30,1]},{a:[44,32,0]}]},
'negativ-kh':{w:'db',sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[4,-53,0]},{a:[14,-14,1]}]},
'negativ-multi':{w:'bs',sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],bg:[['rail',70]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[11,-52,0]},{a:[13,-14,1]}]},
'pallof':{w:'st',hold:1,c:[98,64],p:[{o:'a',x:92,y:169,t:4,l:[166,192],a:[14,16,1]},{a:[54,8,0]}]},
'pallof-drehen':{v:'f',c:[190,62],cm:1,p:[{l:[166,178],a:{x:146,y:62,m:1},t:0,a2:{x:134,y:62,m:1}},{a:{x:66,y:62,m:1},a2:{x:54,y:62,m:1}}]},
'piratenschiff':{v:'f',w:'k1',d:[0.7,0.7],p:[{l:[172,178],a:{x:54,y:46,m:1},t:-6,a2:{x:46,y:42,m:1}},{a:{x:154,y:42,m:1},t:6,a2:{x:146,y:46,m:1}}]},
'pistol':{p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[95,90],l2:[150,165]},{t:40,l:[84,212],l2:[84,92]}]},
'pistol-kb':{w:'ku',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[17,14,10,27],l2:[150,165]},{t:36,l:[84,212],l2:[84,92]}]},
'pistol-lh':{w:'bb',sc:[['box',20,140,40,38]],p:[{o:'h',x:88,y:88,t:8,l:{x:92,y:169},l2:{x:42,y:134},f2:255,a:[-7,-4,-5,23]},{x:76,y:128,t:34}]},
'pistol-multipresse':{w:'bs',bg:[['rail',97]],p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23],l2:[150,165]},{t:41,l:[84,212],l2:[84,92]}]},
'plank':{hold:2,p:[{o:'t',x:28,y:177,t:84,h:78,l:[264,264],f:172,a:[180,90]},{t:85,l:[265,265]}]},
'plank-hoch':{p:[{o:'t',x:28,y:177,t:84,h:78,l:[264,264],f:172,a:[180,90]},{t:110,h:118,l:[238,238],f:150,a:[150,90]}]},
'power-clean':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:12,l:[122,203],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'power-clean-block':{w:'bb',sc:[['box',126,146,24,32]],d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[135,192],t:52,a:{x:104,y:136},h:50},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{t:12,l:[122,203],a:[10,-2,25,3],h:6},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'power-jerk':{w:'bb',d:[0.5,0.3,0.9,1.1],hold:0.3,p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[10,-2,25,3],h:0},{t:4,l:[150,196]},{t:8,l:[140,199],a:[0,-54,0],h:6},{a:[0,-54,0]}]},
'power-snatch':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:107,y:76},h:0,f:104},{t:18,l:[122,203],a:[0,-54,0],h:6},{t:4,l:[178,183],a:[0,-54,0],h:0}]},
'power-snatch-block':{w:'bb',sc:[['box',126,146,24,32]],d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[135,192],t:52,a:{x:104,y:136},h:50},{y:166,t:-4,l:[180,183],a:{x:107,y:76},h:0,f:104},{t:18,l:[122,203],a:[0,-54,0],h:6},{t:4,l:[178,183],a:[0,-54,0],h:0}]},
'power-stairs':{w:'kb',w2:'',d:[1,0.3,1.2,0.6],bg:[['box',106,160,40,18],['box',146,142,40,36]],p:[{o:'a',x:86,y:169,t:46,l:[122,202],a:[176,178]},{t:6,l:[172,186],a:[128,120]}]},
'pull-through':{w:'ro',c:[14,160],p:[{o:'a',x:92,y:169,t:72,l:[150,190],a:{x:80,y:128},h:54},{t:2,l:[178,184],a:{x:104,y:92},h:2}]},
'push-press':{w:'bb',d:[0.5,0.3,1.2],hold:0.3,p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[10,-2,25,3],h:0},{t:4,l:[150,196]},{a:[0,-54,0]}]},
'push-press-nacken':{w:'bb',d:[0.5,0.3,1.2],hold:0.3,p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[-7,-4,-5,23],h:0},{t:4,l:[150,196]},{a:[0,-54,0]}]},
'rack-delivery':{w:'bs',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[80,175],h:0},{a:[10,-2,25,3]}]},
'rack-pull':{w:'bb',sc:[['box',126,146,24,32]],p:[{o:'a',x:92,y:169,l:[135,192],t:52,a:{x:104,y:136},h:50},{t:3,l:[178,183],a:{x:104,y:94},h:2}]},
'rack-pull-band':{w:'bb',band:[104,178],sc:[['box',126,146,24,32]],p:[{o:'a',x:92,y:169,l:[135,192],t:52,a:{x:104,y:136},h:50},{t:3,l:[178,183],a:{x:104,y:94},h:2}]},
'rdl':{w:'bb',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:{x:104,y:94},h:2},{t:76,l:[152,190],a:{x:106,y:131},h:58}]},
'rdl-defizit':{w:'bb',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:{x:104,y:94},h:2},{t:82,l:[152,190],a:{x:106,y:140},h:58}],bg:[['box',66,178,52,12]]},
'rdl-einbeinig':{w:'kb',w2:'',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[180,178],h:2,a2:[176,172],l2:[178,183]},{t:80,l:[166,185],h:60,a2:[170,150],l2:[268,266]}]},
'rdl-gestreckt':{w:'bb',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:{x:104,y:94},h:2},{t:86,l:[160,185],a:{x:108,y:137},h:58}]},
'rdl-kh':{w:'db',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:{x:104,y:94},h:2},{t:76,l:[158,186],a:{x:106,y:131},h:58}]},
'rdl-multipresse':{w:'bs',p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:{x:104,y:94},h:2},{t:82,l:[160,185],a:{x:104,y:136},h:58}],bg:[['rail',104]]},
'reifen':{sc:[],w:'reifen',d:[1.2,1],p:[{o:'a',x:92,y:169,l:[100,194],t:72,a:{x:112,y:158},h:50},{t:28,l:[165,192],a:[88,78],h:10}]},
'renegade':{w:'dv',p:[{o:'t',x:22,y:177,t:73,h:66,l:[253,253],f:166,a:{x:148,y:171},a2:{x:148,y:171}},{a:[-16,24,1]}]},
'reverse-butterfly':{v:'f',sc:[['pad',78,140,122,140,8],['line',100,144,100,177],['lev',100,10,'w',0,-6],['lev',100,10,'w2',0,-6]],p:[{y:128,l:[160,180,0.2,0.8],a:[92,90,0.3,-0.6]},{a:[92,88,1,0.9]}]},
'reverse-crunch':{p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[6,96],a:{x:113,y:172}},{y:148,t:-112,l:[-38,58]}]},
'reverse-crunch-kabel':{cp:'a',c:[186,168],p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[6,96],a:{x:113,y:172}},{y:148,t:-112,l:[-38,58]}]},
'reverse-crunch-negativ':{sc:[['pad',40,98,124,140,9],['line',60,110,60,177],['line',112,136,112,177]],p:[{o:'h',x:106,y:118,t:-62,h:-56,l:[10,110],a:[-62,-62]},{y:112,t:-78,l:[-30,70]}]},
'reverse-crunch-schlinge':{sc:[['line',28,-10,28,128,2]],p:[{o:'h',x:96,y:136,t:80,h:72,l:{x:16,y:128},a:{x:150,y:174}},{x:104,y:120,t:96,h:88,l:{x:66,y:136,s:-1}}]},
'reverse-flys':{v:'f',hf:1,w:'db',p:[{ts:0.4,cs:0.5,l:[168,182],a:[182,180]},{a:[96,90]}]},
'reverse-flys-kabel':{v:'f',hf:1,c:[10,168],p:[{ts:0.4,cs:0.5,l:[168,182],a:[190,205],a2:[170,175]},{a:[96,90]}]},
'reverse-flys-kabel-hoch':{v:'f',c:[10,40],c2:[190,40],p:[{l:[172,178],a:[92,90,0.3,-0.6]},{a:[94,90,1,0.9]}]},
'reverse-flys-liegend':{v:'f',top:1,nf:1,w:'dv',sc:[['pad',100,64,100,126,40]],p:[{y:112,l:[172,179],cs:1,a:[90,90,0.3,0.1]},{a:[92,88,1,0.9]}]},
'reverse-flys-liegend-ein':{v:'f',top:1,nf:1,w:'dv',w2:'',sc:[['pad',100,64,100,126,40]],p:[{y:112,l:[172,179],cs:1,a:[90,90,0.3,0.1],a2:[150,178,0.9,0.9]},{a:[92,88,1,0.9]}]},
'reverse-flys-sitz':{v:'f',hf:1,w:'db',sc:[['pad',78,140,122,140,8]],p:[{ts:0.4,cs:0.5,l:[160,180,0.2,0.8],a:[178,180],y:128},{a:[96,90]}]},
'rickshaw':{w:'bb',cy:0.3,p:[{o:'h',x:96,y:91,t:2,l:[158,172],l2:[200,216],a:[180,180]},{y:88,l:[178,182],l2:[172,222]},{l:[200,216],l2:[158,172]},{y:88,l:[172,222],l2:[178,182]}]},
'rolle-adduktoren':{d:[1.4,1.4],sc:[['roll',66,169,9]],p:[{o:'h',x:92,y:152,t:84,h:72,l:[238,290],l2:[268,268],a:[176,92]},{x:84}]},
'rolle-beinrueckseite':{d:[1.4,1.4],sc:[['roll',104,169,9]],p:[{o:'h',x:72,y:153,t:-34,h:-10,l:[88,90],a:{x:36,y:169}},{x:86}]},
'rolle-fuss':{sc:[['roll',126,174,5]],d:[1.2,1.2],p:[{o:'h',x:96,y:88,t:2,l:{x:112,y:159},l2:[179,182],f:88,a:[3,44,-13,25]},{l:{x:122,y:159}}]},
'rolle-gesaess':{d:[1.4,1.4],sc:[['roll',94,169,9]],p:[{o:'h',x:92,y:150,t:-42,h:-14,l:{x:136,y:169},l2:{x:172,y:169},a:{x:52,y:170}},{x:98}]},
'rolle-latissimus':{v:'f',d:[1.4,1.4],bg:[['roll',64,169,9]],p:[{x:104,y:150,rot:-88,l:[177,181],h:4,a:[172,178],a2:[10,4]},{x:96}]},
'rolle-nacken':{d:[1.4,1.4],sc:[['roll',50,170,8]],p:[{o:'h',x:110,y:162,t:-88,h:-84,l:{x:148,y:169},a:{x:116,y:172}},{h:-98}]},
'rolle-quadrizeps':{d:[1.4,1.4],sc:[['roll',66,169,9]],p:[{o:'h',x:92,y:150,t:82,h:70,l:[268,268],a:[176,92]},{x:80}]},
'rolle-ruecken':{d:[1.4,1.4],sc:[['roll',62,169,9]],p:[{o:'h',x:104,y:150,t:-86,h:-70,l:{x:142,y:169},a:[14,12,8,26]},{x:92}]},
'rolle-schienbein':{w:'st',d:[1.2,1.2],p:[{o:'h',x:78,y:160,t:20,h:24,l:{x:122,y:169},a:{x:116,y:128}},{a:{x:126,y:156}}]},
'rolle-seite':{v:'f',d:[1.4,1.4],bg:[['roll',120,169,9]],p:[{x:94,y:150,rot:-88,l:[177,181],h:4,a:[172,130],a2:[6,2]},{x:82}]},
'rolle-unterer-ruecken':{d:[1.4,1.4],sc:[['roll',88,169,9]],p:[{o:'h',x:104,y:152,t:-80,h:-66,l:{x:142,y:169},a:[14,12,8,26]},{x:96}]},
'rolle-wade':{d:[1.4,1.4],sc:[['roll',124,169,9]],p:[{o:'h',x:72,y:156,t:-28,h:-8,l:{x:152,y:158},f:10,a:{x:40,y:170}},{x:84,l:{x:164,y:158}}]},
'rotation-aussen-band':{v:'f',sc:[['rubber','w',[10,90]]],p:[{l:[172,178],a:[178,270,1,0.8],a2:[150,230,0.8,0.8]},{a:[178,92,1,0.9]}]},
'rotation-aussen-kabel':{v:'f',c:[16,104],p:[{l:[172,178],a:[178,270,1,0.8],a2:[150,230,0.8,0.8]},{a:[178,92,1,0.9]}]},
'rotation-innen-band':{v:'f',sc:[['rubber','w',[190,90]]],p:[{l:[172,178],a:[178,92,1,0.9],a2:[150,230,0.8,0.8]},{a:[178,270,1,0.8]}]},
'rotation-innen-kabel':{v:'f',c:[184,104],p:[{l:[172,178],a:[178,92,1,0.9],a2:[150,230,0.8,0.8]},{a:[178,270,1,0.8]}]},
'rotation-liegend':{v:'f',p:[{y:150,rot:-90,l:[176,182],h:0,a:[176,272,1,0.9],a2:[6,2]},{a:[176,90,1,0.9]}],w:'db',w2:''},
'rucking':{sc:[['load','s',-20,20,18,36]],cy:0.3,p:[{o:'h',x:96,y:91,t:5,l:[158,172],l2:[200,216],a:[200,172],a2:[160,140]},{y:88,l:[178,182],l2:[172,222],a:[184,176],a2:[178,170]},{l:[200,216],l2:[158,172],a:[160,140],a2:[200,172]},{y:88,l:[172,222],l2:[178,182],a:[178,170],a2:[184,176]}]},
'rudergeraet':{bg:[['line',20,168,190,168,5],['wheel',180,148,18],['line',150,140,158,166,6]],sc:[['load','h',0,14,24,6]],w:'st',c:[176,140],nt:1,d:[0.8,0.3,1.2,0.4],p:[{o:'h',x:106,y:146,t:26,h:10,l:{x:146,y:150},f:62,a:[50,12,0]},{x:68,t:-16,h:-8,a:[12,30,1]}]},
'rudern-bank-hoch':{w:'bb',sc:[['bench',60,146,100]],p:[{o:'h',x:84,y:88,t:90,h:84,l:[262,262],a:[0,54,0]},{a:[-8,16,1]}]},
'rudern-geraet':{w:'st',sc:[['bench',58,106,140],['pad',102,70,102,104,8],['line',102,104,102,177],['lev',176,40,'w',0,0]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[52,14,0],h:4},{a:[14,26,1]}]},
'rudern-geraet-hoch':{w:'st',sc:[['bench',58,106,140],['pad',102,80,102,108,8],['line',102,108,102,177],['lev',150,6,'w',0,0]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[38,-39,0],h:-2},{a:[14,8,1]}]},
'rudern-kb-ein':{w:'kb',w2:'',p:[{o:'h',x:84,y:98,t:66,l:{x:108,y:169},a:[0,54,0],h:52,l2:{x:62,y:165},a2:{x:114,y:128}},{a:[-20,16,1]}]},
'rudern-kb-wechsel':{w:'kb',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[-20,16,1],h:52,a2:[2,54,0]},{a:[2,54,0],a2:[-20,16,1]}]},
'rudern-kb-zwei':{w:'kb',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[2,54,0],h:52},{a:[-20,16,1]}]},
'rudern-kh':{w:'db',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[2,54,0],h:52},{a:[-20,16,1]}]},
'rudern-kh-ein':{w:'dv',w2:'',sc:[['bench',66,168,146]],p:[{o:'h',x:82,y:96,t:76,h:66,l:{x:74,y:169},l2:[172,262],a2:{x:134,y:140},a:[0,54,0]},{a:[-22,14,1]}]},
'rudern-kh-neutral':{w:'dv',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[2,54,0],h:52},{a:[-20,16,1]}]},
'rudern-lh':{w:'bb',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[2,54,0],h:52},{a:[-20,16,1]}]},
'rudern-lh-unter':{w:'bb',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[2,54,0],h:52},{a:[-24,20,1]}]},
'rudern-multi':{w:'bs',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[0,54,0],h:52},{a:[0,14,1]}],bg:[['rail',124]]},
'rudern-nacken-lh':{w:'bb',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[6,54,0],h:52},{a:[4,12,1]}]},
'rudern-schraeg-kh':{w:'db',sc:[['pad',62,148,124,106,9],['line',96,128,96,177]],p:[{o:'h',x:74,y:126,t:54,h:44,l:{x:38,y:165},f:118,a:[2,54,0]},{a:[-8,16,1]}]},
'rudern-schraeg-lh':{w:'bb',sc:[['pad',62,148,124,106,9],['line',96,128,96,177]],p:[{o:'h',x:74,y:126,t:54,h:44,l:{x:38,y:165},f:118,a:[2,54,0]},{a:[-8,16,1]}]},
'rudern-schulterblatt':{w:'db',sc:[['pad',62,148,124,106,9],['line',96,128,96,177]],p:[{o:'h',x:74,y:126,t:54,h:44,l:{x:38,y:165},f:118,a:[2,54,0]},{a:[2,46,1]}]},
'rudern-tbar':{w:'bs',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[-4,52,0],h:52},{a:[-14,16,1]}],sc:[['lev',28,172,'w',0,0]]},
'rudern-tbar-ein':{w:'bs',p:[{o:'a',x:92,y:169,t:66,l:[152,191],a:[-4,52,0],h:52,a2:[150,160]},{a:[-14,16,1]}],sc:[['lev',28,172,'w',0,0]]},
'rudern-tbar-liegend':{w:'bs',sc:[['pad',62,148,124,106,9],['line',96,128,96,177],['lev',30,174,'w',0,0]],p:[{o:'h',x:74,y:126,t:54,h:44,l:{x:38,y:165},f:118,a:[2,52,0]},{a:[-4,18,1]}]},
'rudern-wasser':{bg:[['water',0,178],['line',20,168,190,162,7]],sc:[['load','h',0,14,24,6],['cord','w',150,176]],w:'st',nt:1,d:[0.8,0.3,1.2,0.4],p:[{o:'h',x:106,y:146,t:26,h:10,l:{x:146,y:150},f:62,a:[50,12,0]},{x:68,t:-16,h:-8,a:[12,30,1]}]},
'rueckenschwimmen':{nf:1,bg:[['water',16,74]],cy:0.4,p:[{o:'h',x:96,y:88,t:-90,h:-90,l:[92,86],l2:[84,94],a:[170,180],a2:[10,0]},{l:[84,94],l2:[92,86],a:[90,90],a2:[-88,-88]},{a:[10,0],a2:[170,180]},{l:[84,94],l2:[92,86],a:[-88,-88],a2:[90,90]}]},
'russian-twist':{v:'f',d:[0.9,0.9],p:[{y:160,l:[52,198,0.5,0.6],t:-5,a:{x:70,y:146,m:1},a2:{x:58,y:146,m:1}},{t:5,a:{x:142,y:146,m:1},a2:{x:130,y:146,m:1}}]},
'russian-twist-kabel':{v:'f',w:'st',bl:4,c:[186,90],cm:1,d:[1.1,1.1],p:[{y:160,l:[52,198,0.5,0.6],t:-5,a:{x:72,y:116,m:1},a2:{x:60,y:116,m:1}},{t:5,a:{x:144,y:116,m:1},a2:{x:132,y:116,m:1}}]},
'russian-twist-scheibe':{v:'f',w:'pl',d:[0.9,0.9],p:[{y:160,l:[52,198,0.5,0.6],t:-5,a:{x:70,y:146,m:1},a2:{x:58,y:146,m:1}},{t:5,a:{x:142,y:146,m:1},a2:{x:130,y:146,m:1}}]},
'sandsack':{w:'sack',d:[1,1.2],p:[{o:'a',x:92,y:169,l:[100,194],t:74,a:{x:112,y:152},h:50},{t:-4,l:[178,183],a:[112,80],h:2}]},
'scaption':{v:'f',w:'db',p:[{l:[172,178],a:[170,172]},{a:[76,74,0.9,0.9]}]},
'schattenboxen':{d:[0.3,0.3],p:[{o:'h',x:94,y:94,t:4,l:{x:114,y:169},l2:{x:70,y:166},a:[53,-4,0],a2:[16,0,1]},{x:96,t:8,a:[14,0,1],a2:[54,-4,0]}]},
'scheiben-halten':{w:'pl',hold:2.5,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[180,179]},{a:[180,181]}]},
'scherenschlag':{cy:0.6,p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[84,84],l2:[50,50],a:{x:113,y:172}},{l:[50,50],l2:[84,84]}]},
'schlitten-baer':{sc:[['sled','h',-8,4,-60]],cy:0.3,p:[{o:'h',x:86,y:116,t:78,h:50,l:{x:104,y:162},l2:{x:52,y:162},f:110,f2:125,a:{x:150,y:172},a2:{x:128,y:172}},{y:114,l:{x:80,y:160},l2:{x:76,y:160},f2:115,a:{x:138,y:172},a2:{x:138,y:172}},{l:{x:52,y:162},l2:{x:104,y:162},f:125,f2:110,a:{x:128,y:172},a2:{x:150,y:172}}]},
'schlitten-druecken':{sc:[['sled','w',0,0,-96]],d:[0.5,0.2,1,0.5],p:[{o:'h',x:90,y:92,t:10,l:{x:106,y:169},l2:{x:70,y:166},a:[12,14,-4,26]},{x:98,y:96,t:18,l:{x:124,y:169},l2:{x:66,y:163},f2:115,a:[92,90]}]},
'schlitten-flys':{v:'f',bg:[['line',76,150,92,176,2],['line',124,150,108,176,2]],p:[{l:[168,182],a:[186,186],band:0},{l:[168,182],a:[94,92]}],p0:1},
'schlitten-rudern':{w:'st',sc:[['sled','w',0,0,70]],p:[{o:'a',x:80,y:169,l:[130,205],t:20,a:[108,106]},{t:2,a:[-14,26,1]}]},
'schlitten-rueckwaerts':{sc:[['sled','w',0,0,44]],cy:0.3,p:[{o:'h',x:96,y:97,t:-18,l:[158,172],l2:[200,216],a:[95,88]},{y:94,l:[178,182],l2:[172,222]},{l:[200,216],l2:[158,172]},{y:94,l:[172,222],l2:[178,182]}]},
'schlitten-schieben':{bg:[['line',158,78,158,172,5],['box',140,166,48,10]],cy:0.3,p:[{o:'h',x:88,y:89,t:48,l:[112,205],l2:[206,255],a:{x:157,y:84},a2:{x:157,y:84},h:20},{y:93,l:[170,188],l2:[168,285]},{l:[206,255],l2:[112,205]},{y:93,l:[168,285],l2:[170,188]}]},
'schlitten-trizeps':{sc:[['sled','w',0,0,-60]],p:[{o:'h',x:92,y:94,t:20,l:{x:112,y:169},l2:{x:64,y:163},f2:115,a:[52,290]},{a:[52,50]}]},
'schlitten-ueberkopf':{sc:[['sled','w',0,0,80]],cy:0.3,p:[{o:'h',x:96,y:91,t:-6,l:[158,172],l2:[200,216],a:[20,24]},{y:88,l:[178,182],l2:[172,222]},{l:[200,216],l2:[158,172]},{y:88,l:[172,222],l2:[178,182]}]},
'schlitten-ziehen':{sc:[['sled','h',-8,0,-70]],cy:0.3,p:[{o:'h',x:96,y:84,t:24,l:[112,205],l2:[206,255],a:[215,120],a2:[130,45]},{y:88,l:[170,188],l2:[168,285],a:[185,95],a2:[178,80]},{l:[206,255],l2:[112,205],a:[130,45],a2:[215,120]},{y:88,l:[168,285],l2:[170,188],a:[178,80],a2:[185,95]}]},
'schraeg':{w:'bb',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[6,-53,0]},{a:[18,-12,1]}]},
'schraeg-geraet':{w:'st',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177],['lev',24,30,'w',0,0]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[28,-44,0]},{a:[22,-10,1]}]},
'schraeg-kabel':{w:'',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],c:[24,168],nt:1,p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[6,-53,0]},{a:[18,-12,1]}]},
'schraeg-kh':{w:'db',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[6,-53,0]},{a:[18,-12,1]}]},
'schraeg-kh-neutral':{w:'dv',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[6,-53,0]},{a:[18,-12,1]}]},
'schraeg-multi':{w:'bs',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],bg:[['rail',74]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[13,-52,0]},{a:[14,-14,1]}]},
'schulter-multi':{w:'bs',bg:[['rail',90]],sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[12,4,1],h:0},{a:[10,-52,0]}]},
'schulterblatt-zug':{v:'f',nf:1,sc:[['line',30,20,170,20,5],['line',34,20,34,190,4],['line',166,20,166,190,4]],p:[{y:122,l:[174,182],a:{x:130,y:20}},{y:115}]},
'schulterpresse':{w:'st',sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['lev',34,52,'w',0,0]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[12,0,1],h:0},{a:[10,-52,0]}]},
'scott':{w:'bb',sc:[['bench',58,102,140],['pad',108,88,136,124,9],['line',122,112,122,177]],p:[{o:'h',x:80,y:128,t:16,l:[90,180],a:[138,136],h:10},{a:[138,8]}]},
'scott-ein':{w:'db',sc:[['bench',58,102,140],['pad',108,88,136,124,9],['line',122,112,122,177]],p:[{o:'h',x:80,y:128,t:16,l:[90,180],a:[138,136],h:10,a2:[150,100]},{a:[138,8]}],w2:''},
'scott-geraet':{w:'st',sc:[['bench',58,102,140],['pad',108,88,136,124,9],['line',122,112,122,177],['lev',124,106,'w',0,0]],p:[{o:'h',x:80,y:128,t:16,l:[90,180],a:[138,136],h:10},{a:[138,8]}]},
'scott-hammer':{w:'dv',sc:[['bench',58,102,140],['pad',108,88,136,124,9],['line',122,112,122,177]],p:[{o:'h',x:80,y:128,t:16,l:[90,180],a:[138,136],h:10},{a:[138,8]}]},
'scott-kabel':{w:'st',sc:[['bench',58,102,140],['pad',108,88,136,124,9],['line',122,112,122,177]],c:[178,168],p:[{o:'h',x:80,y:128,t:16,l:[90,180],a:[138,136],h:10},{a:[138,8]}]},
'scott-kh':{w:'db',sc:[['bench',58,102,140],['pad',108,88,136,124,9],['line',122,112,122,177]],p:[{o:'h',x:80,y:128,t:16,l:[90,180],a:[138,136],h:10},{a:[138,8]}]},
'scott-stehend':{w:'db',w2:'',sc:[['pad',108,66,142,106,9],['line',126,90,126,177]],p:[{o:'a',x:92,y:169,t:12,l:[177,184],a:[138,136],a2:[3,44,-13,25]},{a:[138,8]}]},
'scott-sz':{w:'bs',sc:[['bench',58,102,140],['pad',108,88,136,124,9],['line',122,112,122,177]],p:[{o:'h',x:80,y:128,t:16,l:[90,180],a:[138,136],h:10},{a:[138,8]}]},
'seil-abseilen':{sc:[['cord','w',146,-20],['cord','w',124,178]],p:[{o:'a',x:92,y:169,t:3,h:6,l:[178,182],a:{x:138,y:56}},{t:-30,h:-24,l:[150,150],f:104,a:{x:78,y:68}}]},
'seilklettern':{nf:1,sc:[['line',112,-20,112,200,4]],d:[0.8,0.8],p:[{o:'h',x:98,y:120,t:2,l:{x:112,y:190},a:{x:112,y:18},a2:{x:112,y:36}},{y:96,l:{x:112,y:140}}]},
'seilspringen':{v:'f',cy:0.2,sc:[['seil']],p:[{l:[176,180],a:[160,118],up:0},{up:10}]},
'seit-ball':{v:'f',bg:[['ball',84,150,28]],p:[{x:108,y:122,rot:-78,l:[168,178],l2:[176,182],t:-10,a:[40,300],a2:[30,310]},{t:22}]},
'seit-crunch':{v:'f',p:[{y:158,rot:-90,l:[176,182],h:0,t:0,a:[40,300],a2:[6,2]},{t:16}]},
'seit-klappmesser':{v:'f',p:[{y:158,rot:-90,l:[178,180],h:0,t:0,a:[40,300],a2:[6,2]},{l:[140,146],l2:[178,180],t:18,a:[50,310]}]},
'seitbeuge':{v:'f',w:'db',p:[{l:[168,178],a:[172,178],t:16,a2:[30,310]},{a:[184,182],t:-8}],w2:''},
'seitbeuge-kabel':{v:'f',c:[180,8],p:[{l:[168,178],a:[28,20],t:-4,a2:[150,230,0.8,0.8]},{a:[70,330],t:20}]},
'seitbeuge-lh':{v:'f',w:'bb',hf:1,d:[1.2,1.2],p:[{l:[168,178],a:[150,20,0.7,0.9],t:-16},{t:16}]},
'seitheben':{v:'f',w:'db',p:[{l:[172,178],a:[172,174]},{a:[93,90]}]},
'seitheben-band':{v:'f',w:'',p:[{l:[172,178],a:[168,172]},{a:[93,90]}],sc:[['rubber','w','a'],['rubber','w2','a2']]},
'seitheben-ein':{v:'f',w:'db',p:[{l:[172,178],a:[172,174],a2:[150,230,0.8,0.8]},{l:[172,178],a:[93,90]}],w2:'',p0:1},
'seitheben-gebeugt':{v:'f',w:'db',p:[{l:[172,178],a:[168,200]},{a:[92,150]}]},
'seitheben-halten':{v:'f',w:'db',p:[{l:[172,178],a:[95,92]},{a:[92,90]}],hold:2.5},
'seitheben-kabel':{v:'f',w:'',p:[{l:[172,178],a:[186,200],a2:[150,230,0.8,0.8]},{l:[172,178],a:[93,90]}],c:[16,168],p0:1},
'seitheben-kabel-sitz':{v:'f',c:[16,168],c2:[184,168],sc:[['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{y:128,l:[160,180,0.2,0.8],a:[184,196]},{a:[93,90]}]},
'seitheben-seitlage':{v:'f',w:'db',w2:'',p:[{y:150,rot:-90,l:[176,182],h:0,a:[178,182],a2:[6,2]},{a:[92,90]}]},
'seitheben-sitz':{v:'f',w:'db',sc:[['pad',78,140,122,140,8],['line',100,144,100,177]],p:[{y:128,l:[160,180,0.2,0.8],a:[168,172]},{a:[93,90]}]},
'seitsprung':{v:'f',sc:[['cone',100,20]],d:[0.3,0.3,0.3,0.3],hold:0.1,p:[{x:52,l:[168,186,0.8,1],a:[140,80,0.9,0.9],t:-4},{x:100,l:[150,200,0.8,0.9],a:[120,60],up:30},{x:148,l:[168,186,0.8,1],a:[140,80,0.9,0.9],t:4},{x:100,l:[150,200,0.8,0.9],a:[120,60],up:30}],p0:1},
'seitsprung-ein':{v:'f',sc:[['cone',100,20]],d:[0.3,0.3,0.3,0.3],hold:0.1,p:[{x:52,l:[168,186,0.8,1],a:[140,80,0.9,0.9],t:-4,l2:[150,210,0.7,0.9]},{x:100,l:[150,200,0.8,0.9],a:[120,60],up:30,l2:[150,210,0.7,0.9]},{x:148,l:[168,186,0.8,1],a:[140,80,0.9,0.9],t:4,l2:[150,210,0.7,0.9]},{x:100,l:[150,200,0.8,0.9],a:[120,60],up:30,l2:[150,210,0.7,0.9]}],p0:1},
'seitsprung-wechsel':{v:'f',d:[0.3,0.3,0.3,0.3],hold:0.1,p:[{x:56,l:[130,200,0.8,0.9],l2:[176,178],t:-6,a:[120,70],a2:[160,100]},{x:100,l:[150,180],l2:[150,180],up:16,a:[120,70]},{x:144,l:[176,178],l2:[130,200,0.8,0.9],t:6,a:[160,100],a2:[120,70]},{x:100,l:[150,180],l2:[150,180],up:16,a:[120,70]}],p0:1},
'seitsprung-weit':{v:'f',sc:[],d:[0.3,0.3,0.3,0.3],hold:0.1,p:[{x:52,l:[168,186,0.8,1],a:[140,80,0.9,0.9],t:-4},{x:100,l:[150,200,0.8,0.9],a:[120,60],up:30},{x:148,l:[168,186,0.8,1],a:[140,80,0.9,0.9],t:4},{x:100,l:[150,200,0.8,0.9],a:[120,60],up:30}],p0:1},
'seitstuetz':{v:'f',hold:2.5,p:[{x:96,y:150,rot:-76,l:[176,181],a:[172,176],a2:[90,4,1,0.9]},{y:146,rot:-72}]},
'shotgun':{w:'st',c:[176,110],p:[{o:'h',x:88,y:96,t:14,l:{x:112,y:169},l2:{x:66,y:166},a:[52,14,0],a2:[3,44,-13,25]},{t:2,a:[-4,32,1]}]},
'shrugs-geraet':{v:'f',w:'',sc:[['lev',20,60,'w',0,0],['lev',180,60,'w2',0,0]],p:[{l:[172,178],a:[176,178]},{sy:8}]},
'shrugs-hinten':{v:'f',w:'bs',bg:[['rail',26],['rail',174]],p:[{l:[172,178],a:[176,178]},{sy:8}]},
'shrugs-hinten-lh':{v:'f',w:'bb',p:[{l:[172,178],a:[176,178]},{sy:8}]},
'shrugs-kabel':{v:'f',w:'st',c:[100,172],cm:1,nt:1,bl:10,p:[{l:[172,178],a:[184,182]},{sy:8}]},
'shrugs-kh':{v:'f',w:'dv',p:[{l:[172,178],a:[176,178]},{sy:8}]},
'shrugs-lh':{v:'f',w:'bb',p:[{l:[172,178],a:[176,178]},{sy:8}]},
'shrugs-schraeg':{w:'bb',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[4,-50,1]},{x:100,a:[6,-54,0]}]},
'shrugs-schraeg-kh':{w:'dv',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[4,-50,1]},{x:100,a:[6,-54,0]}]},
'shrugs-schraeg-multi':{w:'bs',bg:[['rail',70]],sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[4,-50,1]},{x:100,a:[6,-54,0]}]},
'shrugs-sprung':{v:'f',w:'bb',p:[{l:[172,178],a:[176,178]},{sy:8}]},
'sissy':{w:'pl',p:[{o:'t',x:112,y:178,t:4,l:[177,184],a:[14,12,8,26]},{t:-38,l:[138,232],f:118}]},
'situp':{p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[-3,-17,17,-12]},{t:-14,h:-2}]},
'situp-band':{sc:[['rubber','s',[8,172]]],p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[-3,-17,17,-12]},{t:-14,h:-2}]},
'situp-gewicht':{w:'pl',p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[4,0]},{t:-14,h:-2}]},
'situp-lh':{w:'bb',sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[2,0]},{t:-20,h:-6}]},
'situp-wurf':{w:'mb',d:[0.5,0.3,1,0.6],p:[{o:'h',x:104,y:166,t:-90,h:-86,l:{x:134,y:169},a:[-84,-96]},{t:-20,h:-6,a:[62,60]}]},
'skullcrusher':{w:'bs',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[-8,-4]},{a:[-14,-118]}]},
'skullcrusher-band':{w:'st',sc:[['bench',34,116,140]],band:[14,166],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[-8,-4]},{a:[-14,-118]}]},
'skullcrusher-kabel':{w:'st',sc:[['bench',34,116,140]],c:[12,140],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[-8,-4]},{a:[-14,-118]}]},
'skullcrusher-kh':{w:'dv',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[-6,-4]},{a:[-8,-118]}]},
'skullcrusher-kh-ein':{w:'dv',sc:[['bench',34,116,140]],w2:'',p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[-6,-4],a2:[60,300]},{a:[-8,-118]}]},
'skullcrusher-lh':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[-8,-4]},{a:[-14,-118]}]},
'skullcrusher-negativ':{w:'bs',sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[-6,-4]},{a:[-14,-118]}]},
'skullcrusher-negativ-kh':{w:'dv',sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[-6,-4]},{a:[-10,-118]}]},
'skullcrusher-schraeg':{w:'bs',sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[-6,-2]},{a:[-10,-122]}]},
'skullcrusher-schraeg-kabel':{w:'ro',c:[10,70],sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[-6,-118]},{a:[2,20]}]},
'snatch':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:107,y:76},h:0,f:104},{t:32,l:[90,213],a:[0,-54,0],h:12},{t:4,l:[178,183],a:[0,-54,0],h:0}]},
'snatch-balance':{w:'bb',d:[0.5,0.5,1],hold:0.3,p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[-7,-4,-5,23]},{t:10,l:[155,193]},{t:32,l:[90,213],a:[0,-54,0],h:12}]},
'snatch-block':{w:'bb',sc:[['box',126,146,24,32]],d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[135,192],t:52,a:{x:104,y:136},h:50},{y:166,t:-4,l:[180,183],a:{x:107,y:76},h:0,f:104},{t:32,l:[90,213],a:[0,-54,0],h:12},{t:4,l:[178,183],a:[0,-54,0],h:0}]},
'spell-caster':{v:'f',w:'db',d:[0.7,0.7],p:[{l:[164,178],t:-8,a:{x:74,y:96},a2:{x:50,y:92}},{t:8,a:{x:150,y:92},a2:{x:126,y:96}}]},
'spider':{w:'bs',sc:[['pad',72,142,122,92,9],['line',96,122,96,177]],p:[{o:'h',x:72,y:118,t:46,h:38,l:{x:40,y:166},f:110,a:[180,178]},{a:[180,52]}]},
'spider-kh':{w:'db',sc:[['pad',72,142,122,92,9],['line',96,122,96,177]],p:[{o:'h',x:72,y:118,t:46,h:38,l:{x:40,y:166},f:110,a:[180,178]},{a:[180,52]}]},
'spinne':{p:[{o:'t',x:22,y:177,t:87,h:80,l:[267,267],f:166,a:{x:150,y:174},l2:[267,267]},{l2:[3,12,-1]}]},
'split-clean':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:105,y:86},h:0,f:104},{o:'h',x:96,y:116,t:4,l:{x:124,y:169},l2:{x:62,y:161},f2:125,h:0,a:[10,-2,25,3]},{t:3,l:[178,183],a:[10,-2,25,3],h:0}]},
'split-jerk':{w:'bb',d:[0.5,0.3,0.9,1.1],hold:0.3,p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[10,-2,25,3],h:0},{t:4,l:[150,196]},{o:'h',x:96,y:110,t:2,l:{x:120,y:169},l2:{x:66,y:161},f2:125,a:[0,-54,0]},{a:[0,-54,0]}]},
'split-kh':{w:'db',p:[{o:'h',x:96,y:93,t:3,l:{x:122,y:169},l2:{x:66,y:162},f2:118,a:[180,180]},{y:126}]},
'split-lh':{w:'bb',p:[{o:'h',x:96,y:93,t:3,l:{x:122,y:169},l2:{x:66,y:162},f2:118,a:[-7,-4,-5,23]},{y:126}]},
'split-snatch':{w:'bb',d:[0.5,0.3,0.8,1.1],hold:0.3,p:[{o:'a',x:92,y:169,l:[100,194],t:68,a:{x:102,y:159},h:50},{y:166,t:-4,l:[180,183],a:{x:107,y:76},h:0,f:104},{o:'h',x:96,y:116,t:4,l:{x:124,y:169},l2:{x:62,y:161},f2:125,h:0,a:[0,-54,0]},{t:4,l:[178,183],a:[0,-54,0],h:0}]},
'sprint':{cy:0.1,p:[{o:'h',x:96,y:84,t:16,l:[112,205],l2:[206,255],a:[215,120],a2:[130,45]},{y:88,l:[170,188],l2:[168,285],a:[185,95],a2:[178,80]},{l:[206,255],l2:[112,205],a:[130,45],a2:[215,120]},{y:88,l:[168,285],l2:[170,188],a:[178,80],a2:[185,95]}]},
'sprint-berg':{bg:[['slope',-20,190,220,150]],cy:0.2,p:[{o:'h',x:96,y:84,t:20,l:[112,205],l2:[206,255],a:[215,120],a2:[130,45]},{y:88,l:[170,188],l2:[168,285],a:[185,95],a2:[178,80]},{l:[206,255],l2:[112,205],a:[130,45],a2:[215,120]},{y:88,l:[168,285],l2:[170,188],a:[178,80],a2:[185,95]}]},
'sprunghocke':{d:[0.3,0.1,0.5,0.3],p:[{o:'a',x:92,y:169,t:38,l:[90,213],a:[225,215]},{o:'h',x:96,y:58,t:3,l:[178,182],a:[20,8],f:140}],cy:0},
'sprunghocke-lh':{w:'bb',d:[0.3,0.1,0.5,0.5],p:[{o:'a',x:92,y:169,t:34,l:[110,207],a:[-7,-4,-5,23]},{o:'h',x:96,y:62,t:4,l:[178,182],f:140}]},
'squat-jerk':{w:'bb',d:[0.5,0.3,0.9,1.1],hold:0.3,p:[{o:'a',x:92,y:169,t:3,l:[178,183],a:[10,-2,25,3],h:0},{t:4,l:[150,196]},{t:32,l:[90,213],a:[0,-54,0],h:12},{a:[0,-54,0]}]},
'start':{d:[0.3,0.2,0.6,1],p:[{o:'h',x:88,y:110,t:90,h:68,l:{x:108,y:169},l2:{x:52,y:162},f2:130,a:{x:140,y:172},a2:[230,200]},{o:'h',x:100,y:88,t:38,l:[190,212],l2:[95,190],a:[215,130],a2:[120,40]}],p0:1},
'step-kh':{w:'db',sc:[['box',100,144,56,34]],p:[{o:'h',x:88,y:90,t:14,l:{x:122,y:135},l2:{x:82,y:169},a:[180,180]},{x:120,y:53,t:4,l2:[183,215]}]},
'step-knie':{sc:[['box',100,144,56,34]],p:[{o:'h',x:88,y:90,t:14,l:{x:122,y:135},l2:{x:82,y:169},a:[184,140]},{x:120,y:53,t:4,l2:[95,185],a:[215,130],a2:[140,60]}]},
'step-lh':{w:'bb',sc:[['box',100,144,56,34]],p:[{o:'h',x:88,y:90,t:14,l:{x:122,y:135},l2:{x:82,y:169},a:[-7,-4,-5,23]},{x:120,y:53,t:4,l2:[183,215]}]},
'sternsprung':{v:'f',d:[0.3,0.1,0.5,0.4],p:[{l:[150,186,0.7,1],ts:0.8,a:[150,210]},{l:[148,150],a:[42,38],up:34}],p0:1},
'sternum':{nf:1,sc:[['bar',108,18,200]],p:[{o:'h',x:102,y:120,t:2,l:[168,222],a:{x:108,y:18}},{x:84,y:78,t:-46,l:[150,190],h:-60}]},
'strarm':{w:'st',c:[152,8],p:[{o:'a',x:92,y:169,t:18,l:[177,184],a:[62,64],h:8},{t:12,a:[160,162]}]},
'strarm-seil':{w:'ro',c:[152,8],p:[{o:'a',x:92,y:169,t:18,l:[177,184],a:[62,64],h:8},{t:12,a:[162,166]}]},
'sumo':{v:'f',w:'bb',p:[{l:[103,182,0.8,1],a:[184,184],ts:0.6,cs:0.8},{l:[159,159],a:[184,184]}],p0:1},
'sumo-high-pull':{v:'f',w:'k1',d:[0.6,0.2,1,0.5],p:[{l:[103,182,0.8,1],a:[194,189],ts:0.7,cs:0.8},{l:[159,159],a:[88,262,1,0.9]}],p0:1},
'superman':{hold:1,p:[{o:'h',x:92,y:166,t:90,h:66,l:[270,270],a:[92,92]},{t:78,h:54,l:[278,280],a:[78,76]}]},
'svend':{w:'pl',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[14,16,1]},{a:[54,8,0]}]},
'swing':{w:'kb',w2:'',d:[0.6,0.1,0.6,0.1],p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122},a2:[172,160]},{t:2,l:[178,183],a:[92,90],h:0}]},
'swing-kh':{w:'dv',d:[0.6,0.1,0.6,0.1],p:[{o:'a',x:92,y:169,l:[140,194],t:66,h:44,a:{x:68,y:122}},{t:2,l:[178,183],a:[80,78],h:0}]},
'tate':{v:'f',top:1,nf:1,w:'db',sc:[['pad',100,54,100,126,40]],p:[{y:112,l:[172,179],cs:1,a:[90,90,0.2,0.2]},{a:[92,268,0.9,0.9]}]},
'tgu':{w:'ku',w2:'',d:[1.2,1,1,1.3,1.6],hold:0.4,p:[{o:'h',x:92,y:166,t:-90,h:-90,l:{x:126,y:169},l2:[90,91],a:[2,0],a2:[92,90]},{y:164,t:-30,h:-20,a:[4,0],a2:{x:42,y:172}},{x:88,y:140,t:-24,h:-10,l:{x:124,y:169},l2:{x:62,y:170},a:[4,0],a2:{x:42,y:172}},{y:126,t:2,h:0,l:{x:122,y:169},l2:[186,270],a:[4,0],a2:[200,170]},{x:96,y:88,t:4,l:{x:96,y:169},a:[3,0],h:0,l2:{x:93,y:169},a2:[200,170]}]},
'thruster':{w:'ku',d:[1,0.8,1],hold:0.3,p:[{o:'a',x:92,y:169,t:2,l:[178,183],a:[9,-3,6,25],h:0},{t:24,l:[90,213],h:6},{a:[2,-53,0]}]},
'tiefsprung':{sc:[['box',24,128,48,50]],d:[0.4,0.3,0.4,0.8],hold:0.1,p:[{o:'h',x:50,y:38,t:4,l:{x:50,y:119},a:[184,172],f:90,f2:90},{o:'h',x:92,y:70,t:10,l:[160,196],a:[150,120]},{o:'h',x:116,y:114,t:36,l:{x:118,y:169},a:[220,205]},{o:'h',x:124,y:56,t:2,l:[178,184],a:[16,8]}],p0:1},
'trap-bar':{w:'bb',p:[{o:'a',x:92,y:169,l:[97,200],t:50,a:{x:93,y:157},h:50},{t:3,l:[178,183],a:{x:95,y:94},h:2}]},
'treppe':{bg:[['box',60,160,40,18],['box',100,142,40,36],['box',140,124,40,54]],d:[0.6,0.6],cy:0.6,p:[{o:'h',x:96,y:76,t:10,l:{x:114,y:133},l2:{x:82,y:151},a:[200,130],a2:[150,80]},{x:108,y:56,t:8,l2:[80,186],a:[150,80],a2:[200,130]}]},
'trizeps-geraet':{w:'st',sc:[['pad',62,136,54,72],['pad',66,142,104,142],['line',84,146,84,177],['pad',98,112,122,112,8]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[112,10]},{a:[112,112]}]},
'trizeps-kabel-kniend':{w:'ro',c:[10,90],sc:[['bench',128,178,140]],p:[{o:'k',x:72,y:172,t:72,h:64,l:[184,270],f:270,a:[92,312]},{a:[88,88]}]},
'trizeps-kickback':{w:'db',p:[{o:'a',x:92,y:169,t:66,l:[156,190],a:[250,182],h:56},{a:[252,252]}]},
'trizeps-kickback-ein':{w:'db',w2:'',p:[{o:'a',x:92,y:169,t:66,l:[156,190],a:[250,182],h:56,a2:[170,175]},{a:[252,252]}]},
'trizeps-kickback-sitz':{w:'db',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:58,l:[90,180],a:[242,182],h:48},{a:[244,246]}]},
'trizeps-kickback-sitz-ein':{w:'db',w2:'',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:58,l:[90,180],a:[242,182],h:48,a2:[150,160]},{a:[244,246]}]},
'trizeps-ueberkopf':{w:'dv',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,232],h:0},{a:[6,4]}]},
'trizeps-ueberkopf-band':{w:'st',band:'a',p:[{o:'h',x:96,y:92,t:4,h:0,l:{x:116,y:169},l2:{x:74,y:167},a:[10,232]},{a:[6,4]}]},
'trizeps-ueberkopf-ein':{w:'dv',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,232],h:0,a2:[3,44,-13,25]},{a:[6,4]}],w2:''},
'trizeps-ueberkopf-handtuch':{w:'ro',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,232],h:0},{a:[6,4]}],sc:[['go','w',190,0,8]]},
'trizeps-ueberkopf-kabel':{w:'ro',c:[14,150],p:[{o:'h',x:96,y:92,t:12,h:4,l:{x:116,y:169},l2:{x:74,y:167},a:[22,250]},{a:[26,28]}]},
'trizeps-ueberkopf-kabel-hoch':{w:'ro',c:[14,40],p:[{o:'h',x:92,y:96,t:42,h:36,l:{x:120,y:169},l2:{x:64,y:165},a:[56,290]},{a:[60,62]}]},
'trizeps-ueberkopf-kb':{w:'ku',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,232],h:0},{a:[6,4]}]},
'trizeps-ueberkopf-kette':{w:'st',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,232],h:0},{a:[6,4]}],sc:[['hang','w',0,26]]},
'trizeps-ueberkopf-lh':{w:'bs',p:[{o:'a',x:92,y:169,t:4,l:[177,184],a:[10,232],h:0},{a:[6,4]}]},
'trizeps-ueberkopf-sitz':{w:'dv',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[10,232],h:0},{a:[6,4]}]},
'trizeps-ueberkopf-sitz-ein':{w:'dv',w2:'',sc:[['bench',58,106,140]],p:[{o:'h',x:80,y:128,t:0,l:[90,180],a:[10,232],h:0,a2:[160,120]},{a:[6,4]}]},
'trizepsdruecken':{w:'st',c:[140,8],p:[{o:'a',x:92,y:169,t:10,l:[177,184],a:[176,62]},{a:[176,172]}]},
'trizepsdruecken-ein':{w:'st',c:[140,8],p:[{o:'a',x:92,y:169,t:10,l:[177,184],a:[176,62],a2:[3,44,-13,25]},{a:[176,172]}]},
'trizepsdruecken-seil':{w:'ro',c:[140,8],p:[{o:'a',x:92,y:169,t:10,l:[177,184],a:[176,62]},{a:[176,172]}]},
'ueberzug':{w:'dv',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[4,0]},{a:[-76,-82]}]},
'ueberzug-frontheben':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[78,86]},{a:[-78,-84]}]},
'ueberzug-gebeugt':{w:'dv',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[20,-40]},{a:[-62,-128]}]},
'ueberzug-kabel':{w:'st',c:[10,46],sc:[['pad',34,90,94,144,9],['pad',92,146,116,142,8],['line',70,124,70,177],['line',100,148,100,177]],p:[{o:'h',x:98,y:132,t:-50,h:-48,l:{x:142,y:169},a:[-52,-50]},{a:[92,96]}]},
'ueberzug-lh':{w:'bb',sc:[['bench',34,116,140]],p:[{o:'h',x:104,y:128,t:-90,h:-90,l:{x:142,y:169},a:[20,-40]},{a:[-62,-128]}]},
'ueberzug-negativ':{w:'bb',sc:[['pad',40,146,108,126,9],['line',56,146,56,177],['line',100,132,100,177],['on','k',-6,10,6],['on','a',4,-10,5]],p:[{o:'h',x:104,y:116,t:-106,h:-104,l:[74,190],a:[4,0]},{a:[-78,-84]}]},
'unterarm-drehen':{v:'f',top:1,nf:1,w:'db',w2:'',sc:[['pad',100,54,100,126,40]],p:[{y:112,l:[172,179],cs:1,a:[176,92],a2:[165,172]},{a:[176,92,1,0.6]}]},
'waden-band':{w:'',sc:[],p:[{o:'t',x:112,y:170,t:3,l:[178,183],f:80,h:0,a:[9,-3,6,25]},{f:122}],band:'a'},
'waden-esel':{w:'',sc:[['box',100,170,34,9],['pad',140,146,180,146,7],['line',160,150,160,177]],p:[{o:'t',x:112,y:170,t:82,l:[178,183],f:80,h:70,a:[172,90]},{f:122}]},
'waden-geraet':{w:'',sc:[['box',100,170,34,9],['on','s',-1,-10,6],['line',60,26,98,28,4],['line',60,26,60,177]],p:[{o:'t',x:112,y:170,t:3,l:[178,183],f:80,h:0,a:[9,-3,6,25]},{f:122}]},
'waden-kh':{w:'db',sc:[['box',100,170,34,9]],p:[{o:'t',x:112,y:170,t:3,l:[178,183],f:80,h:0,a:[180,180]},{f:122}]},
'waden-lh':{w:'bb',sc:[],p:[{o:'t',x:112,y:170,t:3,l:[178,183],f:80,h:0,a:[-7,-4,-5,23]},{f:122}]},
'waden-multi':{w:'bs',sc:[['box',100,170,34,9]],p:[{o:'t',x:112,y:170,t:3,l:[178,183],f:80,h:0,a:[-7,-4,-5,23]},{f:122}],bg:[['rail',90]]},
'waden-sitz-geraet':{sc:[['bench',58,106,140],['box',112,172,34,7],['on','k',-8,-13,6]],p:[{o:'t',x:126,y:172,t:0,l:[92,180],f:78,a:{x:112,y:118}},{f:114}]},
'waden-sitz-kh':{sc:[['bench',58,106,140],['box',112,172,34,7]],w:'db',w2:'',wp:['k',-10,-13],p:[{o:'t',x:126,y:172,t:0,l:[92,180],f:78,a:{x:112,y:118}},{f:114}]},
'waden-sitz-lh':{sc:[['bench',58,106,140],['box',112,172,34,7]],w:'bb',wp:['k',-10,-13],p:[{o:'t',x:126,y:172,t:0,l:[92,180],f:78,a:{x:112,y:118}},{f:114}]},
'wadendruecken':{sc:[['pad',52,150,30,92],['pad',58,154,84,160],['line',56,156,56,177],['line',96,176,176,76,4],['plate']],p:[{o:'h',x:72,y:142,t:-38,l:[62,-53,0],a:[172,110],f:-14},{f:28}]},
'wandern':{bg:[['slope',-20,182,220,160]],cy:0.3,p:[{o:'h',x:96,y:91,t:10,l:[158,172],l2:[200,216],a:[200,172],a2:[160,140]},{y:88,l:[178,182],l2:[172,222],a:[184,176],a2:[178,170]},{l:[200,216],l2:[158,172],a:[160,140],a2:[200,172]},{y:88,l:[172,222],l2:[178,182],a:[178,170],a2:[184,176]}]},
'wandsprint':{bg:[['wall',164]],d:[0.3,0.2,0.4,0.3],p:[{o:'h',x:84,y:98,t:42,a:{x:163,y:46},h:20,l:[216,222],l2:[216,222],f:110,f2:110},{l2:[110,200]}]},
'weitsprung':{sc:[],d:[0.3,0.3,0.3],hold:0.1,p:[{o:'h',x:46,y:104,t:32,l:{x:42,y:169},a:[220,205]},{x:96,y:70,t:16,l:[104,150],a:[80,60]},{x:150,t:30,l:{x:154,y:169},a:[130,110]}]},
'windmuehle':{v:'f',w:'ku',w2:'',p:[{l:[162,178],a:[4,0],a2:[176,178]},{t:-68,h:-60,a:[-2,0],a2:[176,182]}]},
'windmuehle-zwei':{v:'f',w:'ku',w2:'kb',p:[{l:[162,178],a:[4,0],a2:[176,178]},{t:-60,h:-54,a:[-2,0],a2:[176,182]}]},
'yoke':{sc:[['line',30,24,30,172],['line',150,24,150,172],['line',28,24,152,24,6]],cy:0.3,p:[{o:'h',x:96,y:91,t:6,l:[158,172],l2:[200,216],a:[-7,-4,-5,23]},{y:88,l:[178,182],l2:[172,222]},{l:[200,216],l2:[158,172]},{y:88,l:[172,222],l2:[178,182]}]},
'zehen-tippen':{p:[{o:'h',x:104,y:166,t:-90,h:-90,l:[2,2],a:[8,6]},{t:-58,h:-36,a:[36,26]}]},
'zug-kniend':{w:'ro',c:[160,-6],p:[{o:'k',x:78,y:172,t:4,h:-4,l:[180,270],f:270,a:[36,-41,0]},{t:-4,a:[14,14,1]}]},
'zug-kniend-ein':{w:'st',c:[160,-6],p:[{o:'k',x:78,y:172,t:4,h:-4,l:[180,270],f:270,a:[36,-41,0],a2:[3,44,-13,25]},{t:-4,a:[10,20,1]}]}
};
Object.values(FIGUR.data).forEach(F=>{if(!F.p0)F.p=F.p.map((q,i)=>i?{...F.p[0],...q}:q)});

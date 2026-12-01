/* VIEW A2 (editorial companion to the trend line): "the road that keeps getting longer".
   The same series the line chart plots - mean_drive_miles_weighted for policy rank 1,
   the Most Restrictive group - read at three months: before Dobbs, the first month after,
   and the latest month in the data.
   Length along a fixed winding path is proportional to that average, so the road is a
   SCHEMATIC of a distance, not a route: no clinic coordinates, no geography, no claim
   about any individual's journey. The line chart below carries the full series. */
window.CATL = window.CATL || {};
window.CATL.road = function(rows, sel){
"use strict";
var ns=window.CATL;
var root=document.querySelector(sel);
var r1={}; rows.forEach(function(d){ if(d.policy_rank===1) r1[d.ym]=d.mean_drive_miles_weighted; });
/* Three months: before the decision, the first month after it, and the latest month in the
   data. The story is about access four years on, so the third stop is the end of the series
   rather than a point early in the aftermath. */
var STOPS=[{ym:"2022-05",label:"May 2022",note:"the month before the decision"},
           {ym:"2022-07",label:"July 2022",note:"the first month after"},
           {ym:"2026-07",label:"July 2026",note:"four years after the decision"}]
  .filter(function(s){ return r1[s.ym]!=null; })
  .map(function(s){ s.mi=r1[s.ym]; return s; });
if(STOPS.length<2) return ns.fail(sel,"the Most Restrictive series is missing its key months");
var MAX=d3.max(STOPS,function(s){return s.mi;});
var reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var DUR=reduce?0:900;
var idx=0, shown=0, shownC=null;   // miles currently drawn on each road, so a change tweens from here
var cty=null;                      // the selected county: {label, mi:[one value per STOP, or null]}
var SC=MAX;                        // miles that the full curve stands for; fixed while the dates change
var cEpoch=0;                      // bumped when the county changes, so a stale tween never paints
var fig=root.closest("figure");
var subEl=fig&&fig.querySelector(".fig-sub"), noteEl=fig&&fig.querySelector(".note");
var SUB0=subEl?subEl.textContent:"";
var SUB1="Compare your county’s distance to the nearest abortion clinic to the average of the Most Restrictive policy group";

/* ---- chrome that does not redraw on resize ---- */
root.innerHTML="";
var head=d3.select(root).append("div").attr("class","road-head");
var num=head.append("p").attr("class","road-num").attr("aria-live","polite");
var cap=head.append("p").attr("class","road-cap");
var legend=d3.select(root).append("div").attr("class","road-legend").attr("aria-live","polite").property("hidden",true);
var rowA=legend.append("div").attr("class","road-row avg"), rowC=legend.append("div").attr("class","road-row cty");
[rowA,rowC].forEach(function(r){
  r.append("span").attr("class","road-sw").attr("aria-hidden","true");
  r.append("p").attr("class","n"); r.append("p").attr("class","road-cap");
});
var figWrap=d3.select(root).append("div").attr("class","road-svg");
var scaleNote=d3.select(root).append("p").attr("class","road-scale").property("hidden",true);
var ctl=d3.select(root).append("div").attr("class","controls road-ctl");
var seg=ctl.append("div").attr("class","ctl").call(function(c){
  c.append("span").attr("class","lab").attr("id","lab-road").text("Compare");
  return c.append("div").attr("class","seg").attr("role","group").attr("aria-labelledby","lab-road");
});
var segBox=seg.select(".seg");
STOPS.forEach(function(s,i){
  segBox.append("button").attr("type","button").attr("data-i",i)
    .attr("aria-pressed",i===0?"true":"false").text(s.label)
    .on("click",function(){ go(i,true); });
});

/* ---- the drawing ---- */
var svg,GEO,W,H,roadA,roadC,STROKE,labA,labC,meas,startBoxes=[];
var LH=13;                          // line height of the pin labels
var AVG_COLOR="var(--pol-1)";
function makeRoad(g,d,o){
  var r={};
  // the whole journey, ghosted: the reader can see how much road is still to come
  g.append("path").attr("d",d).attr("fill","none").attr("stroke","var(--rule-strong)")
    .attr("stroke-width",STROKE).attr("stroke-linecap","round").attr("opacity",.55);
  r.surface=g.append("path").attr("d",d).attr("fill","none").attr("stroke",o.color)
    .attr("stroke-width",STROKE).attr("stroke-linecap","round");
  r.centre=g.append("path").attr("d",d).attr("fill","none").attr("stroke",o.dash)
    .attr("stroke-width",2).attr("stroke-linecap","butt").attr("opacity",.9);
  r.path=r.surface.node();
  r.total=GEO?r.path.getTotalLength():0;
  return r;
}
function addMarkers(g,r,o){
  // origin marker stays put; it is a county, not a person
  var p0=GEO?r.path.getPointAtLength(0):{x:o.x0,y:o.y0};
  g.append("circle").attr("cx",p0.x).attr("cy",p0.y).attr("r",5.5)
    .attr("fill","var(--chart-bg)").attr("stroke","var(--ink)").attr("stroke-width",2);
  r.pin=g.append("g");
  // Violet, the access colour: the same token the catchment map rings its destination
  // with. The accent stays reserved for an emphasised subset and site chrome.
  r.pin.append("circle").attr("r",7).attr("fill","var(--pol-7)")
    .attr("stroke","var(--chart-bg)").attr("stroke-width",2.5);
  r.car=g.append("g").attr("aria-hidden","true");
  r.car.append("rect").attr("x",-7).attr("y",-3.5).attr("width",14).attr("height",7).attr("rx",2.5)
    .attr("fill",o.carFill).attr("stroke",o.carStroke).attr("stroke-width",1.5);
  return p0;
}
function textW(t){ meas.text(t); return meas.node().getComputedTextLength(); }
function labelStyle(t){ return t.attr("font-size",11.5).attr("fill","var(--ink-2)").attr("text-anchor","middle")
  .attr("paint-order","stroke").attr("stroke","var(--chart-bg)").attr("stroke-width",3.5); }
function draw(){
  figWrap.selectAll("*").interrupt();
  figWrap.html("");
  W=ns.width(figWrap.node()); var narrow=W<520;
  STROKE=narrow?16:20;
  var base=narrow?210:250;
  svg=figWrap.append("svg").attr("viewBox","0 0 "+W+" "+base).attr("role","img")
    .attr("aria-labelledby","road-t road-d");
  svg.append("title").attr("id","road-t").text(cty
    ?"Schematic roads comparing the average distance to the nearest open clinic in the Most Restrictive states with the distance for "+cty.label
    :"Schematic road showing the average distance to the nearest open clinic in the Most Restrictive states");
  svg.append("desc").attr("id","road-d");
  meas=svg.append("text").attr("font-size",11.5).attr("opacity",0).attr("aria-hidden","true");
  var avgName="Most Restrictive average", avgW=cty?textW(avgName):0;
  GEO=typeof meas.node().getComputedTextLength==="function"&&typeof svg.node().createSVGPoint==="function";

  // one winding path, scaled to the box; length along it stands in for miles
  var h=base-46-52, w=W-68;
  // with a county, the rotated "Most Restrictive average" label stands left of the start of the top
  // road and needs that much height above it
  var mt=cty?Math.max(46,Math.ceil(avgW+14-0.82*h)):46, m={l:34,r:34,t:mt,b:52};
  var d="M"+m.l+","+(m.t+h*0.82)+
        "C"+(m.l+w*0.16)+","+(m.t+h*0.82)+" "+(m.l+w*0.16)+","+(m.t+h*0.12)+" "+(m.l+w*0.34)+","+(m.t+h*0.12)+
        "S"+(m.l+w*0.52)+","+(m.t+h*0.92)+" "+(m.l+w*0.68)+","+(m.t+h*0.92)+
        "S"+(m.l+w*0.86)+","+(m.t+h*0.18)+" "+(m.l+w)+","+(m.t+h*0.18);
  H=m.t+h+m.b+(cty?STROKE:0);
  svg.attr("viewBox","0 0 "+W+" "+H);
  // Every SVG engine implements these, but if one does not, degrade to a drawn road
  // plus the exact figure rather than replacing the whole figure with an error.
  var probe=svg.append("path").attr("d",d).attr("fill","none");
  GEO=GEO&&typeof probe.node().getTotalLength==="function"&&typeof probe.node().getPointAtLength==="function";
  probe.remove();
  startBoxes=[];
  var gA=svg.append("g");
  roadA=makeRoad(gA,d,{color:AVG_COLOR,dash:"var(--road-line)"});
  var p0=addMarkers(gA,roadA,{x0:m.l,y0:m.t+h*0.82,carFill:"var(--ink)",carStroke:"var(--chart-bg)"});
  roadA.pts=GEO?sample(roadA):[];
  var startLab=svg.append("text").attr("font-size",11.5).attr("fill","var(--ink-3)");
  if(!cty){
    startLab.attr("x",p0.x).attr("y",p0.y+26).attr("text-anchor","middle").text("County");
  } else {
    // the average's label: above the road's outer side. The road leaves the start steeply upward, so
    // the label reads upward along its left edge rather than across the climb.
    var ax=p0.x-STROKE/2-4, ay=p0.y+6;
    startLab.attr("transform","translate("+ax+","+ay+") rotate(-90)").attr("text-anchor","start").text(avgName);
    startBoxes.push({x0:ax-10,x1:ax+4,y0:ay-avgW,y1:ay});
  }
  roadC=null; labC=null;
  if(cty){
    var gC=svg.append("g"), dC=d;
    if(GEO){
      // the county road is the average's curve pushed one stroke width along its normal, so the two
      // bands touch along their whole length (a plain downward shift would overlap on the steep climbs)
      dC="M"+roadA.pts.map(function(q){ return (q.x+q.nx*STROKE).toFixed(2)+","+(q.y+q.ny*STROKE).toFixed(2); }).join("L");
    } else gC.attr("transform","translate(0,"+STROKE+")");
    // the county road is --ink, so its centre dashes and car take the surface colour:
    // --ink is dark in light mode and light in dark mode, --surface-1 the reverse
    roadC=makeRoad(gC,dC,{color:"var(--ink)",dash:"var(--chart-bg)"});
    var q0=addMarkers(gC,roadC,{x0:m.l,y0:m.t+h*0.82+STROKE,carFill:"var(--chart-bg)",carStroke:"var(--ink)"});
    roadC.pts=GEO?sample(roadC):[];
    var cy=(GEO?q0.y:m.t+h*0.82+STROKE)+STROKE/2+14;
    svg.append("text").attr("x",p0.x-6).attr("y",cy).attr("text-anchor","start").attr("font-size",11.5)
      .attr("fill","var(--ink-3)").text(cty.label);
    var cw=textW(cty.label);
    startBoxes.push({x0:p0.x-6,x1:p0.x-6+cw,y0:cy-10,y1:cy+3});
  }
  labA=labelStyle(svg.append("text"));
  if(cty) labC=labelStyle(svg.append("text"));
  reserve(); describe();
  paint(shown,shownC);
}
// points along a road every ~3px, each with its unit tangent and the unit normal on its lower side
function sample(r){
  var n=Math.max(2,Math.ceil(r.total/3)), a=[];
  for(var i=0;i<=n;i++){
    var L=r.total*i/n, p=r.path.getPointAtLength(L);
    var p1=r.path.getPointAtLength(Math.min(r.total,L+2)), p2=r.path.getPointAtLength(Math.max(0,L-2));
    var tx=p1.x-p2.x, ty=p1.y-p2.y, tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
    a.push({x:p.x,y:p.y,nx:-ty,ny:tx});
  }
  return a;
}

// dashes only along the stretch already travelled, then one gap longer than the path
function centreDash(len,total){
  var a=[],used=0,on=11,off=13;
  while(used<len-1){ var dOn=Math.min(on,len-used); a.push(dOn); used+=dOn;
    if(used>=len) break; var dOff=Math.min(off,len-used); a.push(dOff); used+=dOff; }
  a.push(0,total+40);
  return a.join(" ");
}
function hideRoad(r){ r.pin.attr("opacity",0); r.car.attr("opacity",0); }
// draws one road to mi; returns where its pin is (and the road's normal there) for the labels
function paintRoad(r,mi){
  if(mi==null||!GEO){
    if(!GEO&&mi!=null){ r.surface.attr("stroke-dasharray",null); r.centre.attr("stroke-dasharray","11 13"); }
    else { r.surface.attr("stroke-dasharray","0 "+(r.total+40)); r.centre.attr("stroke-dasharray","0 "+(r.total+40)); }
    hideRoad(r); return null;
  }
  var pathEl=r.path, L=r.total*Math.min(1,mi/SC);
  r.surface.attr("stroke-dasharray",L+" "+(r.total+40));
  r.centre.attr("stroke-dasharray",centreDash(L,r.total));
  var pe=pathEl.getPointAtLength(L);
  r.pin.attr("transform","translate("+pe.x+","+pe.y+")");
  var pb=pathEl.getPointAtLength(Math.max(0,L-4)), pf=pathEl.getPointAtLength(Math.min(r.total,L+4));
  var tx=pf.x-pb.x, ty=pf.y-pb.y, tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
  var cl=Math.max(0,L-30), pc=pathEl.getPointAtLength(cl), pa=pathEl.getPointAtLength(Math.max(0,cl-6));
  var ang=Math.atan2(pc.y-pa.y,pc.x-pa.x)*180/Math.PI;
  r.car.attr("transform","translate("+pc.x+","+pc.y+") rotate("+ang+")").attr("opacity",L>44?1:0);
  r.pin.attr("opacity",1);
  return {x:pe.x,y:pe.y,nx:-ty,ny:tx};   // (nx,ny): the normal on the road's lower side
}

/* A label for a pin goes on the road's outer side (side -1 above the average, +1 below the county),
   perpendicular to the road and clear of its band. Candidates run outward in distance and fan out
   in angle; the first that fits inside the drawing and touches no road, pin, car or other label wins. */
function rectGap(b,p){ var dx=Math.max(b.x0-p.x,0,p.x-b.x1), dy=Math.max(b.y0-p.y,0,p.y-b.y1); return Math.hypot(dx,dy); }
function overlaps(a,b,pad){ return a.x0<b.x1+pad&&b.x0<a.x1+pad&&a.y0<b.y1+pad&&b.y0<a.y1+pad; }
function placeLabel(el,variants,pin,side,avoid){
  var half=STROKE/2, need=half+3, best=null;
  var roads=(roadA.pts||[]).concat(roadC&&roadC.pts?roadC.pts:[]);
  for(var vi=0;vi<variants.length;vi++){
    var lines=variants[vi], bw=0; lines.forEach(function(t){ bw=Math.max(bw,textW(t)); });
    var bh=lines.length*LH, dds=[half+6,half+14,half+24,half+38,half+54];
    for(var di=0;di<dds.length;di++){
      var angs=[0,-22,22,-45,45,-70,70,-95,95];
      for(var ai=0;ai<angs.length;ai++){
        var a=angs[ai]*Math.PI/180, bx=side*pin.nx, by=side*pin.ny;
        var ux=bx*Math.cos(a)-by*Math.sin(a), uy=bx*Math.sin(a)+by*Math.cos(a);
        var sup=bw/2*Math.abs(ux)+bh/2*Math.abs(uy);
        var cx=pin.x+ux*(dds[di]+sup), cy=pin.y+uy*(dds[di]+sup);
        cx=Math.min(W-bw/2-2,Math.max(bw/2+2,cx)); cy=Math.min(H-bh/2-2,Math.max(bh/2+2,cy));
        var box={x0:cx-bw/2,x1:cx+bw/2,y0:cy-bh/2,y1:cy+bh/2,cx:cx,cy:cy,lines:lines};
        var clear=1e9, i;
        for(i=0;i<roads.length;i++){ var g=rectGap(box,roads[i])-half; if(g<clear) clear=g; }
        var ok=clear>=3;
        for(i=0;ok&&i<avoid.length;i++) if(overlaps(box,avoid[i],3)) ok=false;
        for(i=0;ok&&i<startBoxes.length;i++) if(overlaps(box,startBoxes[i],3)) ok=false;
        if(ok){ setLabel(el,box); return box; }
        if(!best||clear>best.clear) best=Object.assign(box,{clear:clear});
      }
    }
  }
  setLabel(el,best); return best;
}
function setLabel(el,box){
  el.selectAll("tspan").remove();
  box.lines.forEach(function(t,i){
    el.append("tspan").attr("x",box.cx).attr("y",box.cy-(box.lines.length-1)*LH/2+i*LH+4).text(t);
  });
}
function paint(mi,mc){
  var pa=paintRoad(roadA,mi), pc=roadC?paintRoad(roadC,mc):null;
  var avg="nearest clinic · "+ns.f1(mi)+" mi", boxA=null;
  if(labA){
    if(pa) boxA=placeLabel(labA,[[avg],["nearest clinic",ns.f1(mi)+" mi"]],pa,-1,[]);
    labA.attr("opacity",pa?1:0);
  }
  if(labC){
    if(pc) placeLabel(labC,[[ns.f1(mc)+" mi"]],pc,1,boxA?[boxA]:[]);
    labC.attr("opacity",pc?1:0);
  }
  if(!cty){ num.html(ns.f1(mi)+"<small> mi</small>"); return; }
  rowA.select(".n").classed("na",false).html(ns.f1(mi)+"<small> mi</small>");
  var n=rowC.select(".n");
  if(mc==null) n.classed("na",true).text("not available");
  else n.classed("na",false).html(ns.f1(mc)+"<small> mi</small>");
}

function countyMi(i){ return cty?cty.mi[i]:null; }
function avgCapFor(i){ var s=STOPS[i];
  return "<b>"+s.label+"</b>"+s.note+" &middot; Most Restrictive states, average"; }
function ctyCapFor(i){ var s=STOPS[i], c=countyMi(i);
  var t="<b>"+s.label+"</b>"+s.note+" &middot; road miles from "+cty.label;
  if(c!=null&&i>0&&cty.mi[0]!=null&&ns.f1(c)===ns.f1(cty.mi[0])) t+=" &middot; no change since May 2022";
  return t; }
/* The legend never changes size on a date click: the number sits in a column as wide as the widest
   value it can show, and each caption keeps the height of the tallest of its three dates at this width. */
function reserve(){
  var probe=d3.select(root).append("p").attr("class","road-num").attr("aria-hidden","true")
    .style("position","absolute").style("visibility","hidden").style("white-space","nowrap")
    .html("888.8<small> mi</small>");
  root.style.setProperty("--numw",Math.ceil(probe.node().getBoundingClientRect().width)+2+"px");
  probe.remove();
  var items=cty?[[rowA.select(".road-cap"),avgCapFor],[rowC.select(".road-cap"),ctyCapFor]]:[[cap,avgCapFor]];
  items.forEach(function(it){
    var el=it[0].node(); if(!el||!el.offsetParent) return;
    var cur=el.innerHTML, mx=0; el.style.minHeight="0";
    STOPS.forEach(function(_,i){ el.innerHTML=it[1](i); mx=Math.max(mx,el.offsetHeight); });
    el.innerHTML=cur; el.style.minHeight=mx+"px";
  });
}
function describe(){
  var s=STOPS[idx], c=countyMi(idx);
  if(!cty){
    svg.select("#road-d").text("In "+s.label+", the average distance to the nearest open clinic across counties in the "+
      "Most Restrictive policy group was "+ns.f1(s.mi)+" road miles. The road is drawn to scale against "+
      ns.f1(MAX)+" miles and is schematic, not a route.");
    cap.html(avgCapFor(idx));
    return;
  }
  rowA.select(".road-cap").html(avgCapFor(idx));
  rowC.select(".road-cap").html(ctyCapFor(idx));
  svg.select("#road-d").text("In "+s.label+", the average distance to the nearest open clinic across counties in the "+
    "Most Restrictive policy group was "+ns.f1(s.mi)+" road miles. For "+cty.label+" the distance was "+
    (c==null?"not available":ns.f1(c)+" road miles")+". Both roads are drawn to the same scale, against "+ns.f1(SC)+
    " miles, and are schematic, not routes.");
}
function go(i,animate){
  idx=i;
  segBox.selectAll("button").attr("aria-pressed",function(){ return +this.dataset.i===idx?"true":"false"; });
  var tA=STOPS[idx].mi, tC=countyMi(idx), ep=cEpoch;
  figWrap.selectAll("*").interrupt();                 // never leave a half-finished tween running
  if(!animate||reduce||DUR===0||!GEO){ shown=tA; shownC=tC; paint(shown,shownC); describe(); return; }
  var fA=shown, fC=shownC==null?0:shownC;
  svg.transition().duration(DUR).ease(d3.easeCubicInOut)
    .tween("road",function(){
      var ia=d3.interpolateNumber(fA,tA), ic=d3.interpolateNumber(fC,tC==null?0:tC);
      return function(t){ if(ep!==cEpoch) return; shown=ia(t); shownC=tC==null?null:ic(t); paint(shown,shownC); };
    })
    .on("end interrupt",function(){ if(ep!==cEpoch) return; shown=tA; shownC=tC; paint(shown,shownC); });
  describe();
}
/* the county's road: scale, legend, text. Rebuilds the drawing when the county changes. */
function applyCounty(){
  cEpoch++;
  var on=!!cty;
  var vals=on?cty.mi.filter(function(v){return v!=null;}):[];
  var cmax=vals.length?d3.max(vals):null;
  SC=on&&cmax!=null?Math.max(MAX,cmax):MAX;
  head.property("hidden",on); legend.property("hidden",!on);
  rowA.select(".road-sw").style("background","var(--pol-1)");
  rowC.select(".road-sw").style("background","var(--ink)");
  var ext=on&&cmax!=null&&cmax>MAX;
  scaleNote.property("hidden",!ext);
  if(ext) scaleNote.text("Scale extended to fit "+cty.label+"’s "+ns.f1(cmax)+"-mile road. The average itself has not changed.");
  if(subEl) subEl.textContent=on?SUB1:SUB0;
  if(noteEl){
    var b=noteEl.querySelector(".road-both"); if(b) b.remove();
    if(on){ var sp=document.createElement("span"); sp.className="road-both"; sp.textContent=" Both roads use the same scale."; noteEl.appendChild(sp); }
  }
  draw(); go(idx,false); onScroll();
}

/* ---- the road advances as it scrolls, keyed to the Compare buttons. B is the bottom edge of the button
   row, VH the viewport height. May until the whole row is in view (B <= VH-16): July 2022. A short extra
   distance D later (B <= VH-16-D): July 2026. D is chosen so that when the last date fires the whole graphic,
   from the legend's top to the buttons, still sits below the 58px nav. Only a boundary crossing moves
   the date, with 8px of hysteresis, so resting on a boundary never makes the road flip. ---- */
var NAV=58, EDGE=16, HYST=8, zone=0, ticking=false;
function triggers(){
  var vh=window.innerHeight, rb=ctl.node().getBoundingClientRect().bottom;
  var lg=(cty?legend:head).node().getBoundingClientRect();
  var graphic=rb-lg.top;                              // legend top to button row bottom
  var room=(vh-EDGE-graphic)-NAV;                     // legend top to nav bottom when July fires
  var D=room-8>0?Math.min(140,room-8):60;             // taller than the visible area: 60
  return {B:rb,t1:vh-EDGE,t2:vh-EDGE-D};
}
function zoneStart(){ var t=triggers(); return Math.min(STOPS.length-1,t.B<=t.t2?2:t.B<=t.t1?1:0); }
function checkZone(){
  ticking=false;
  var t=triggers(), z=zone, last=STOPS.length-1, again=true;
  while(again){
    again=false;
    if(z===0){ if(t.B<=t.t1){ z=1; again=true; } }
    else if(z===1){
      if(t.B<=t.t2&&z<last){ z=2; again=true; }
      else if(t.B>t.t1+HYST){ z=0; again=true; }
    } else if(t.B>t.t2+HYST){ z=1; again=true; }
  }
  z=Math.min(z,last);
  if(z===zone) return;
  zone=z; go(z,true);
}
function onScroll(){ if(!ticking){ ticking=true; window.requestAnimationFrame(checkZone); } }
window.addEventListener("scroll",onScroll,{passive:true});
window.addEventListener("resize",onScroll);

draw(); zone=zoneStart(); go(zone,false);
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ reserve(); });
ns.onResize(function(){ draw(); paint(shown,shownC); });

ns.onCounty(function(f){
  if(!f){ cty=null; applyCounty(); return; }
  var r=ns.countyRow(f); if(!r) return;
  cEpoch++; figWrap.selectAll("*").interrupt();       // drop any tween running for the previous county
  ns.get("monthly").then(function(mo){
    if(ns.county!==f) return;                         // the reader moved on while it loaded
    var a=mo.byFips[f];
    cty={label:r.label, mi:STOPS.map(function(s){
      var k=mo.months.indexOf(s.ym); var v=a&&k>=0?a[k]:null; return v==null?null:v; })};
    applyCounty();
  }).catch(function(e){ console.error(e); });
});
};

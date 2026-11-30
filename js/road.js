/* VIEW 1, the road view: how far the nearest open clinic is, at four moments.
   Same series as the month-by-month view (mean_drive_miles_weighted, women 15-44 weighted):
   policy rank 1 (Most Restrictive) at four months, plus rank 7 (Most Protective) in the latest
   month for contrast.

   Honest by construction: every road is a STRAIGHT line from the same starting x, drawn with
   butt caps, and its pixel length is exactly miles x one shared scale (an axis in miles sits
   underneath). Nothing is animated, so no frame can mislead. The road is a picture of a
   distance, not a route or a travel time. A dashed guide marks the pre-Dobbs distance so the
   later roads can be read against it. */
window.CATL = window.CATL || {};
window.CATL.road = function(rows, sel){
"use strict";
var ns=window.CATL;
var root=document.querySelector(sel);
var r1={}, r7={}, yms=[];
rows.forEach(function(d){
  if(d.policy_rank===1){ r1[d.ym]=d.mean_drive_miles_weighted; yms.push(d.ym); }
  if(d.policy_rank===7) r7[d.ym]=d.mean_drive_miles_weighted;
});
yms.sort(); var LAST=yms[yms.length-1];
var MOMENTS=[
  {ym:"2022-05",note:"Month before Dobbs"},
  {ym:"2022-07",note:"First month after"},
  {ym:"2023-01",note:"Eight months after"},
  {ym:LAST,note:"Latest data"}
].filter(function(m){ return r1[m.ym]!=null; }).map(function(m){
  m.label=ns.mo(ns.parseYM(m.ym)); m.mi=r1[m.ym]; return m;
});
if(MOMENTS.length<2||r7[LAST]==null) return ns.fail(sel,"the Most Restrictive series is missing its key months");
var PROT={label:ns.mo(ns.parseYM(LAST)),mi:r7[LAST]};
var cty=null;   // {label, mi:[one per moment, or null]}

root.innerHTML="";
var figWrap=d3.select(root).append("div").attr("class","road-svg");
var legend=d3.select(root).append("div").attr("class","legend road-legend");
var scaleNote=d3.select(root).append("p").attr("class","note road-scale");

function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;"); }
function legendHtml(){
  return "<span><i class='sw' style='background:var(--pol-1)'></i>Most Restrictive states, average</span>"+
    "<span><i class='sw' style='background:var(--pol-7)'></i>Most Protective states, average</span>"+
    (cty?"<span><i class='sw' style='background:var(--ink)'></i>"+esc(cty.label)+" (selected county)</span>":"")+
    "<span><i class='sw dot' style='background:var(--ink)'></i>Nearest open clinic</span>";
}

function draw(){
  var W=ns.width(figWrap.node()), wide=W>=620;
  var T=wide?18:15;                        // road width
  var LW=wide?170:0, RW=wide?84:74, x0=(wide?LW:12)+6;
  var all=MOMENTS.map(function(m){return m.mi;}).concat([PROT.mi]);
  var cvals=cty?cty.mi.filter(function(v){return v!=null;}):[];
  var cmax=cvals.length?d3.max(cvals):null;
  var DATAMAX=Math.max(d3.max(all), cmax||0);
  var nt=Math.max(3,Math.floor((W-x0-RW)/90));
  var SC=d3.scaleLinear().domain([0,DATAMAX]).nice(nt).domain()[1];   // axis end: a round number past the longest road
  var px=(W-x0-RW)/SC;                      // pixels per mile: shared by every road
  function X(mi){ return x0+mi*px; }

  figWrap.html("");
  var svg=figWrap.append("svg").attr("role","img").attr("aria-labelledby","road-t road-d");
  svg.append("title").attr("id","road-t").text("Roads drawn to scale: average distance to the nearest open abortion clinic");
  var desc="Average road miles to the nearest open abortion clinic, Most Restrictive states: "+
    MOMENTS.map(function(m){ return m.label+" "+ns.f1(m.mi); }).join("; ")+
    ". Most Protective states in "+PROT.label+": "+ns.f1(PROT.mi)+"."+
    (cty?" "+cty.label+": "+MOMENTS.map(function(m,i){ var v=cty.mi[i]; return m.label+" "+(v==null?"not available":ns.f1(v)); }).join("; ")+".":"")+
    " All roads share one scale and are schematic, not routes.";
  svg.append("desc").attr("id","road-d").text(desc);

  var y=26, gap=wide?24:14, groups=[];
  function halo(t){ return t.attr("paint-order","stroke").attr("stroke","var(--chart-bg)").attr("stroke-width",3.5).attr("stroke-linejoin","round"); }
  function lane(g,yc,mi,color,carFill,carStroke,endLabel){
    var len=mi*px;
    g.append("line").attr("x1",x0).attr("x2",x0+len).attr("y1",yc).attr("y2",yc)
      .attr("stroke",color).attr("stroke-width",T).attr("stroke-linecap","butt");
    g.append("line").attr("x1",x0).attr("x2",x0+len).attr("y1",yc).attr("y2",yc)
      .attr("stroke","var(--road-line)").attr("stroke-width",1.5).attr("stroke-dasharray","8 8").attr("opacity",.85);
    g.append("circle").attr("cx",x0).attr("cy",yc).attr("r",4.5).attr("fill","var(--chart-bg)").attr("stroke","var(--ink)").attr("stroke-width",1.8);
    if(len>60) g.append("rect").attr("x",x0+len-34).attr("y",yc-3.5).attr("width",13).attr("height",7).attr("rx",2.5)
      .attr("fill",carFill).attr("stroke",carStroke).attr("stroke-width",1.4).attr("aria-hidden","true");
    g.append("circle").attr("cx",x0+len).attr("cy",yc).attr("r",T/2-1).attr("fill","var(--ink)")
      .attr("stroke","var(--chart-bg)").attr("stroke-width",2);
    halo(g.append("text").attr("x",x0+len+T/2+7).attr("y",yc+4.5).attr("font-size",13).attr("font-weight",600)
      .attr("fill","var(--ink)")).text(endLabel);
  }
  function naLane(g,yc){
    g.append("text").attr("x",x0+10).attr("y",yc+4.5).attr("font-size",12.5).attr("fill","var(--ink-3)").text("not available");
  }
  function label(g,top,h,l1,l2){
    if(wide){
      var cy=top+h/2, two=h>T;              // two roads in the group: three label lines
      g.append("text").attr("x",0).attr("y",two?top+11:cy-1).attr("font-size",13.5).attr("font-weight",600).attr("fill","var(--ink)").text(l1);
      g.append("text").attr("x",0).attr("y",two?top+24:cy+14).attr("font-size",12).attr("fill","var(--ink-3)").text(l2);
      if(two&&cty){
        g.append("rect").attr("x",0).attr("y",top+29).attr("width",9).attr("height",9).attr("rx",1.5).attr("fill","var(--ink)");
        g.append("text").attr("x",14).attr("y",top+37).attr("font-size",12).attr("font-weight",500).attr("fill","var(--ink-2)")
          .text(cty.label.length>22?cty.label.slice(0,21)+"…":cty.label);
      }
    }
  }

  // before the roads, so the pre-Dobbs guide sits behind them
  var guideG=svg.append("g");
  MOMENTS.forEach(function(m,i){
    var g=svg.append("g"), h=cty?2*T+4:T, top=y;
    if(!wide){ halo(g.append("text").attr("x",12).attr("y",y+11).attr("font-size",12.5).attr("font-weight",600).attr("fill","var(--ink)"))
      .text(m.label).append("tspan").attr("font-weight",400).attr("fill","var(--ink-3)").text(" · "+m.note); top=y+18; }
    label(g,top,h,m.label,m.note);
    lane(g,top+T/2,m.mi,"var(--pol-1)","var(--ink)","var(--chart-bg)",ns.f1(m.mi)+" mi");
    if(cty){
      var v=cty.mi[i], yc=top+T+4+T/2;
      if(v==null) naLane(g,yc);
      else lane(g,yc,v,"var(--ink)","var(--chart-bg)","var(--ink)",ns.f1(v)+" mi");
    }
    y=top+h+gap;
  });
  // contrast road
  var gp=svg.append("g"), top=y+(wide?4:0);
  if(!wide){ halo(gp.append("text").attr("x",12).attr("y",top+11).attr("font-size",12.5).attr("font-weight",600).attr("fill","var(--ink)"))
    .text(PROT.label).append("tspan").attr("font-weight",400).attr("fill","var(--ink-3)").text(" · for comparison"); top+=18; }
  label(gp,top,T,PROT.label,"Most Protective states");
  lane(gp,top+T/2,PROT.mi,"var(--pol-7)","var(--ink)","var(--chart-bg)",ns.f1(PROT.mi)+" mi");
  y=top+T+16;

  // pre-Dobbs guide, behind and between the roads
  var gx=X(MOMENTS[0].mi);
  guideG.append("line").attr("x1",gx).attr("x2",gx).attr("y1",16).attr("y2",y-6)
    .attr("stroke","var(--ink-3)").attr("stroke-width",1).attr("stroke-dasharray","3 3");
  guideG.append("text").attr("x",gx+5).attr("y",11).attr("font-size",11.5).attr("fill","var(--ink-3)")
    .text(MOMENTS[0].label+" level, "+ns.f1(MOMENTS[0].mi)+" mi");

  // axis in miles: the proof that length is distance
  var ticks=d3.scaleLinear().domain([0,SC]).ticks(nt).filter(function(t){return t<=SC;});
  var ag=svg.append("g").attr("transform","translate(0,"+y+")");
  ag.append("line").attr("x1",x0).attr("x2",X(SC)).attr("y1",0).attr("y2",0).attr("stroke","var(--rule-strong)");
  ticks.forEach(function(t){
    ag.append("line").attr("x1",X(t)).attr("x2",X(t)).attr("y1",0).attr("y2",5).attr("stroke","var(--rule-strong)");
    ag.append("text").attr("x",X(t)).attr("y",19).attr("text-anchor","middle").attr("font-size",11.5).attr("fill","var(--ink-2)")
      .text(t===0?"0":ns.fmt(t)+(t===ticks[ticks.length-1]?" mi":""));
  });
  var H=y+28;
  svg.attr("viewBox","0 0 "+W+" "+H);

  legend.html(legendHtml());
  var ext=cty&&cmax!=null&&cmax>d3.max(all);   // the county road is the longest
  scaleNote.html("<b>Drawn to scale.</b> Every road starts at the same point and uses the same miles-to-length scale, so lengths compare directly. "+
    "The roads are straight on purpose: they show how far, not which way. They are not routes or travel times."+
    (ext?" The scale was extended to fit "+cty.label+"’s "+ns.f1(cmax)+"-mile road; the averages did not change.":""));
}

draw();
ns.onResize(draw);
ns.onCounty(function(f){
  if(!f){ cty=null; draw(); return; }
  var r=ns.countyRow(f); if(!r) return;
  ns.get("monthly").then(function(mo){
    if(ns.county!==f) return;                         // the reader moved on while it loaded
    var a=mo.byFips[f];
    cty={label:r.label, mi:MOMENTS.map(function(m){
      var k=mo.months.indexOf(m.ym); var v=a&&k>=0?a[k]:null; return v==null?null:v; })};
    draw();
  }).catch(function(e){ console.error(e); });
});

/* the persistence sentence is read from the same series, never typed in */
(function(){
  var after=yms.filter(function(m){return m>="2023-01";}).map(function(m){return r1[m];});
  var set=function(id,t){ var el=document.getElementById(id); if(el) el.textContent=t; };
  set("persist-range",ns.f1(d3.min(after))+" and "+ns.f1(d3.max(after)));
  set("persist-ratio",(r1[LAST]/r1["2022-05"]).toFixed(1));
})();
};

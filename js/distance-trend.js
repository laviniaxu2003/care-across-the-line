/* VIEW A: average road miles to the nearest clinic by policy group, monthly 2019-2026.
   Source: access_trend_by_tier.csv (already weighted by women 15-44; not re-averaged here). */
window.CATL = window.CATL || {};
window.CATL.distanceTrend = function(rows, sel){
"use strict";
var ns=window.CATL;
var root=document.querySelector(sel);
var TIERS=d3.groups(rows,function(d){return d.policy_rank;}).map(function(g){
  return {rank:g[0], name:g[1][0].policy_tier,
    values:g[1].map(function(d){ return {date:ns.parseYM(d.ym), ym:d.ym, v:d.mean_drive_miles_weighted}; })
              .sort(function(a,b){return a.date-b.date;})};
}).sort(function(a,b){return a.rank-b.rank;});
var months=TIERS[0].values.map(function(d){return d.date;});
var RANGES={focus:[ns.parseYM("2022-03"),ns.parseYM("2023-03")], full:[months[0],months[months.length-1]]};
var DOBBS=new Date(2022,5,24);
var show={1:true,7:true,2:false,3:false,4:false,5:false,6:false};
var range="full", cursor=null;
var cty=null;   // the selected county's own line, once its monthly values have arrived: {name, vals}
var COLOR=function(r){ return "var(--pol-"+r+")"; };          // one colour per policy group, ochre -> grey -> Indigo; never red/blue
// Series colour is tuned for a 3px stroke; the -text steps are darkened so the
// direct labels clear 4.5:1 as type. Never red/blue: those read as party colours.
var TEXTCOLOR=function(r){ return r===1||r===7?"var(--pol-"+r+"-text)":"var(--pol-"+r+")"; };
var KEY=["2022-05","2022-07","2023-01",TIERS[0].values[TIERS[0].values.length-1].ym];   // the last is the latest month in the data
function cval(ym){ var t=cty&&cty.vals.filter(function(d){return d.ym===ym;})[0]; return t?t.v:null; }
function val(rank,ym){ var t=TIERS[rank-1].values.filter(function(d){return d.ym===ym;})[0]; return t&&t.v; }

// legend: ranks 1 and 7 are always shown (static keys); the other five are optional checkboxes
var fixed=d3.select("#trend-fixed").html(""), tiers=d3.select("#trend-tiers").html("");
TIERS.forEach(function(t){
  var key=t.rank===1||t.rank===7;
  var lab=(key?fixed.append("span").attr("class","check static"):tiers.append("label").attr("class","check"));
  if(!key){
    lab.append("input").attr("type","checkbox").property("checked",show[t.rank])
      .on("change",function(){ show[t.rank]=this.checked; draw(); });
  }
  lab.append("i").attr("class","sw line").attr("aria-hidden","true").style("background",COLOR(t.rank)).style("height",key?"3px":"2px");
  lab.append("span").text(t.name);
});
var readout=document.createElement("p"); readout.className="counts"; readout.setAttribute("aria-live","polite");
function setReadout(){
  if(!cursor){ readout.innerHTML="Hover, tap, or focus the chart and use the arrow keys to read any month."; return; }
  var ym=d3.timeFormat("%Y-%m")(cursor);
  readout.innerHTML="<b>"+ns.mo(cursor)+"</b>: "+TIERS.filter(function(t){return show[t.rank];}).map(function(t){
    return t.name+" <b>"+ns.f1(val(t.rank,ym))+"</b> mi"; }).join(" · ")+
    (cty?" · "+cty.name+" <b>"+(cval(ym)==null?"not available":ns.f1(cval(ym))+"</b> mi"):"")+
    "<span style='color:var(--ink-3)'> · drag the chart or use the arrow keys for any month</span>";
}

var api=null;   // controls for the chart currently on screen: {zoom(range, animate), stop()}
var REDUCED=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)");
var DUR=900;
function inRangeNow(){ return months.filter(function(m){return m>=RANGES[range][0]&&m<=RANGES[range][1];}); }
function TITLE(r){ return "Average road miles to the nearest abortion clinic by policy group, "+
    (r==="focus"?"March 2022 to March 2023":"January 2019 to July 2026"); }
function xAxis(r,xs,narrow){
  var a=d3.axisBottom(xs).tickSizeOuter(0);
  if(r==="focus") a.ticks(d3.timeMonth.every(narrow?3:2)).tickFormat(d3.timeFormat("%b %Y"));
  else a.ticks(d3.timeYear.every(narrow?2:1)).tickFormat(d3.timeFormat("%Y"));
  return a;
}
function styleAxis(g){
  g.selectAll("text").style("font-size","11.5px").style("fill","var(--ink-2)");
  g.selectAll("line,path").style("stroke","var(--rule)");
}

// Reserve room for the longest readout at the current width (every group, the county, the hint), at least two lines,
// so the readout's bottom edge (the scroll trigger) and the content below never shift as the text changes.
function fitReadout(){
  readout.style.minHeight="0"; readout.style.maxHeight="";
  readout.innerHTML="<b>September 2022</b>: "+TIERS.map(function(t){return t.name+" <b>999.9</b> mi";}).join(" · ")+
    (cty?" · "+cty.name+" <b>999.9</b> mi":"")+"<span> · drag the chart or use the arrow keys for any month</span>";
  var lh=parseFloat(getComputedStyle(readout).lineHeight)||(parseFloat(getComputedStyle(readout).fontSize)*1.5);
  readout.style.minHeight=Math.ceil(Math.max(readout.getBoundingClientRect().height,2*lh))+"px";
}

function draw(){
  if(api) api.stop();
  root.innerHTML="";
  var W=ns.width(root), narrow=W<560, H=narrow?320:400;
  var M={t:24,r:narrow?12:24,b:44,l:narrow?40:52};
  var x=d3.scaleTime().domain(RANGES[range]).range([M.l,W-M.r]);
  var y=d3.scaleLinear().domain([0,240]).range([H-M.b,M.t]);
  if(cty){   // a county can run past 240 miles; widen the scale only then (over the full span, so the y-axis never moves with the zoom)
    var cmax=d3.max(cty.vals,function(d){return d.v;});
    if(cmax>240) y.domain([0,cmax]).nice();
  }
  var svg=d3.select(root).append("svg").attr("viewBox","0 0 "+W+" "+H).attr("tabindex",0)
    .attr("role","img").attr("aria-labelledby","trend-t trend-d");
  var title=svg.append("title").attr("id","trend-t").text(TITLE(range));
  svg.append("desc").attr("id","trend-d").text(document.getElementById("trend-summary").textContent);
  var cid="clip-trend";
  svg.append("clipPath").attr("id",cid).append("rect").attr("x",M.l).attr("y",0).attr("width",W-M.l-M.r).attr("height",H);
  var CLIP="url(#"+cid+")";

  // axes
  var xg=svg.append("g").attr("transform","translate(0,"+(H-M.b)+")").call(xAxis(range,x,narrow));
  styleAxis(xg);
  svg.append("g").attr("transform","translate("+M.l+",0)")
    .call(d3.axisLeft(y).ticks(6).tickSize(-(W-M.l-M.r)))
    .call(function(a){ a.select(".domain").remove(); a.selectAll("line").attr("stroke","var(--rule)");
      a.selectAll("text").attr("font-size",11.5).attr("fill","var(--ink-2)"); });
  svg.append("text").attr("x",M.l).attr("y",M.t-10).attr("font-size",11.5).attr("fill","var(--ink-3)").text("road miles");

  // Dobbs: the decision date, distinct from the monthly observations
  var dg=svg.append("g").attr("clip-path",CLIP);
  // everything after the decision is washed, so the persistence of the higher distances reads as one block
  var after=dg.append("rect").attr("y",M.t).attr("height",H-M.b-M.t).attr("fill","var(--surface-2)").attr("opacity",.7);
  var dline=dg.append("line").attr("y1",M.t).attr("y2",H-M.b)
    .attr("stroke","var(--ink)").attr("stroke-width",2).attr("stroke-dasharray","5 3");
  var dtext=dg.append("text").attr("y",M.t+12).attr("text-anchor","end").attr("font-size",12.5).attr("font-weight",600).attr("fill","var(--ink)")
    .attr("paint-order","stroke").attr("stroke","var(--chart-bg)").attr("stroke-width",3)
    .text(narrow?"Dobbs, Jun 24 2022":"Dobbs decision, June 24, 2022");
  // persistence note: the range of the Most Restrictive average in every month since January 2023, read from the series
  var since=TIERS[0].values.filter(function(v){return v.ym>="2023-01";}).map(function(v){return v.v;});
  var ptext=dg.append("text").attr("font-size",12).attr("fill","var(--ink-2)")
    .text("Every month since Jan 2023: "+ns.f1(d3.min(since))+"\u2013"+ns.f1(d3.max(since))+" mi");

  var line=d3.line().x(function(d){return x(d.date);}).y(function(d){return y(d.v);});
  var vis=TIERS.filter(function(t){return show[t.rank];}).sort(function(a,b){
    return (a.rank===1||a.rank===7)-(b.rank===1||b.rank===7); });   // emphasised lines on top
  var lg=svg.append("g").attr("clip-path",CLIP);
  var tpaths=lg.selectAll("path").data(vis).join("path").attr("fill","none")
    .attr("stroke",function(t){return COLOR(t.rank);})
    .attr("stroke-width",function(t){return t.rank===1||t.rank===7?3:2;});
  // direct labels at the right end: their height follows the last month inside the range
  function lastIn(vals,r,ok){ return vals.filter(function(d){return d.date<=RANGES[r][1]&&(!ok||d.v!=null);}).pop(); }
  function labelYs(r){
    var o={};
    vis.forEach(function(t){ if(t.rank===1||t.rank===7) o[t.rank]=y(lastIn(t.values,r).v)+(t.rank===1?20:-8); });
    if(cty){
      var cl=lastIn(cty.vals,r,true);
      if(cl){
        var ly=y(cl.v)-8, taken=Object.keys(o).map(function(k){return o[k];});
        for(var n=0;n<6&&taken.some(function(v){return Math.abs(v-ly)<14;});n++) ly-=14;
        o.c=ly;
      }
    }
    return o;
  }
  var lab0=labelYs(range), labels=[];   // {el, y0, y1}
  vis.forEach(function(t){
    if(!(t.rank===1||t.rank===7)) return;
    var el=svg.append("text").attr("x",W-M.r-2).attr("text-anchor","end")
      .attr("font-size",12.5).attr("font-weight",600).attr("fill",TEXTCOLOR(t.rank))
      .attr("paint-order","stroke").attr("stroke","var(--chart-bg)").attr("stroke-width",3)
      .text(t.name);
    labels.push({el:el,key:t.rank});
  });
  // the selected county, on top of the tier lines
  var cpath=null;
  if(cty){
    var cline=d3.line().defined(function(d){return d.v!=null;}).x(function(d){return x(d.date);}).y(function(d){return y(d.v);});
    cpath=lg.append("path").attr("fill","none").attr("stroke","var(--ink)").attr("stroke-width",2);
    if(lab0.c!=null){
      var cel=svg.append("text").attr("x",W-M.r-2).attr("text-anchor","end").attr("font-size",12.5).attr("font-weight",600)
        .attr("fill","var(--ink)").attr("paint-order","stroke").attr("stroke","var(--chart-bg)").attr("stroke-width",3).text(cty.name);
      labels.push({el:cel,key:"c"});
    }
  }
  labels.forEach(function(l){ l.y0=l.y1=lab0[l.key]; l.el.attr("y",lab0[l.key]); });
  // annotate May 2022, Jul 2022, Jan 2023 on the Most Restrictive line
  var pos={"2022-05":narrow?["middle",0,20]:["end",-8,16],"2022-07":["start",8,4],"2023-01":narrow?["end",6,-12]:["middle",0,-12]};
  pos[KEY[3]]=["end",-6,-12];
  var ag=svg.append("g").attr("clip-path",CLIP);
  var ann=KEY.map(function(ym){
    var d=TIERS[0].values.filter(function(v){return v.ym===ym;})[0];
    var c=ag.append("circle").attr("cy",y(d.v)).attr("r",4.5)
      .attr("fill","var(--pol-1)").attr("stroke","var(--chart-bg)").attr("stroke-width",2);
    var t=ag.append("text").attr("y",y(d.v)+pos[ym][2]).attr("text-anchor",pos[ym][0])
      .attr("font-size",12).attr("fill","var(--ink)").attr("paint-order","stroke").attr("stroke","var(--chart-bg)").attr("stroke-width",3)
      .text(ns.f1(d.v)+" mi"+(narrow?"":", "+d3.timeFormat("%b %Y")(d.date)));
    return {c:c,t:t,date:d.date,dx:pos[ym][1]};
  });

  // hover / tap / keyboard: a month cursor with persistent readout
  var rule=svg.append("line").attr("y1",M.t).attr("y2",H-M.b).attr("stroke","var(--ink-3)")
    .attr("stroke-width",1).attr("opacity",0);
  var dots=svg.append("g").attr("clip-path",CLIP);
  function placeMarks(){
    if(!cursor){ rule.attr("opacity",0); dots.selectAll("*").remove(); return; }
    var ym=d3.timeFormat("%Y-%m")(cursor);
    rule.attr("x1",x(cursor)).attr("x2",x(cursor)).attr("opacity",.38);
    // series colour keeps the dot tied to its line; the surface ring stops it reading
    // as a data point of its own where lines run close together
    dots.selectAll("circle").data(vis).join("circle").attr("r",3).attr("cx",x(cursor))
      .attr("cy",function(t){return y(val(t.rank,ym));}).attr("fill",function(t){return COLOR(t.rank);})
      .attr("stroke","var(--chart-bg)").attr("stroke-width",1.5);
    if(cty&&cval(ym)!=null) dots.append("circle").attr("r",3).attr("cx",x(cursor)).attr("cy",y(cval(ym)))
      .attr("fill","var(--ink)").attr("stroke","var(--chart-bg)").attr("stroke-width",1.5);
  }
  function place(){ placeMarks(); setReadout(); }
  // everything that depends on the time scale; k (0..1) blends the end labels between ranges
  function render(k){
    dline.attr("x1",x(DOBBS)).attr("x2",x(DOBBS));
    after.attr("x",x(DOBBS)).attr("width",Math.max(0,W-M.r-x(DOBBS)));
    ptext.attr("x",x(ns.parseYM("2023-07"))).attr("y",y(165)).attr("display",narrow?"none":null);
    dtext.attr("x",x(DOBBS)-6);
    tpaths.attr("d",function(t){return line(t.values);});
    if(cpath) cpath.attr("d",cline(cty.vals));
    ann.forEach(function(a){ a.c.attr("cx",x(a.date)); a.t.attr("x",x(a.date)+a.dx); });
    labels.forEach(function(l){ l.el.attr("y",l.y0+(l.y1-l.y0)*k); });
    placeMarks();
  }
  render(1);

  var inRange=inRangeNow();
  // Open on July 2022: the first month after the decision, one of the three months
  // KEY already annotates on the chart and the figure the summary line quotes. Taken
  // from KEY so the default can never drift away from an annotated moment. Escape
  // still clears it; the fallback only matters if a range ever excludes the month.
  if(!cursor&&inRange.length){
    var want=+ns.parseYM(KEY[1]);
    cursor=inRange.filter(function(m){return +m===want;})[0] ||
           inRange.filter(function(m){return m>=DOBBS;})[0] || inRange[inRange.length-1];
  }
  function nearest(px){ var d=x.invert(px), ir=inRangeNow(); return ir.reduce(function(a,b){ return Math.abs(b-d)<Math.abs(a-d)?b:a; }); }
  svg.append("rect").attr("x",M.l).attr("y",M.t).attr("width",W-M.l-M.r).attr("height",H-M.t-M.b)
    .attr("fill","transparent")
    .on("pointermove pointerdown",function(e){ cursor=nearest(d3.pointer(e)[0]); place(); });
  svg.on("keydown",function(e){
    var ir=inRangeNow();
    var i=cursor?ir.findIndex(function(m){return +m===+cursor;}):-1;
    if(e.key==="ArrowRight"){ i=Math.min(ir.length-1,i+1); }
    else if(e.key==="ArrowLeft"){ i=i<0?ir.length-1:Math.max(0,i-1); }
    else if(e.key==="Escape"){ cursor=null; place(); return; }
    else return;
    e.preventDefault(); cursor=ir[i]; place();
  });
  root.appendChild(readout);
  fitReadout();
  place();

  api={
    stop:function(){ svg.interrupt("zoom"); xg.interrupt(); },
    zoom:function(r,animate){
      svg.interrupt("zoom"); xg.interrupt();
      title.text(TITLE(r));
      var tgt=RANGES[r], d0=x.domain(), ys=labelYs(r);
      labels.forEach(function(l){ l.y0=+l.el.attr("y"); l.y1=ys[l.key]!=null?ys[l.key]:l.y0; });
      var xt=d3.scaleTime().domain(tgt).range(x.range());
      if(!animate||(REDUCED&&REDUCED.matches)){
        x.domain(tgt); xg.call(xAxis(r,xt,narrow)); styleAxis(xg);
        labels.forEach(function(l){ l.y0=l.y1; }); render(1); place(); return;
      }
      var i0=d3.interpolateNumber(+d0[0],+tgt[0]), i1=d3.interpolateNumber(+d0[1],+tgt[1]);
      xg.transition().duration(DUR).ease(d3.easeCubicInOut).call(xAxis(r,xt,narrow));
      styleAxis(xg);
      svg.transition("zoom").duration(DUR).ease(d3.easeCubicInOut).tween("zoom",function(){
        return function(k){ x.domain([new Date(i0(k)),new Date(i1(k))]); render(k); };
      }).on("end",function(){ x.domain(tgt); labels.forEach(function(l){ l.y0=l.y1; }); render(1); place(); });
    }
  };
}

// Range switching: buttons and the scroll trigger both go through here
function setRange(r,animate){
  range=r;
  d3.selectAll("#fig-trend [data-range]").attr("aria-pressed",function(){return this.dataset.range===range;});
  if(cursor){ var ir=inRangeNow(); if(!ir.some(function(m){return +m===+cursor;})) cursor=null; }
  if(api) api.zoom(r,animate);
}
d3.selectAll("#fig-trend [data-range]").on("click",function(){ setRange(this.dataset.range,true); });

// Scroll trigger: zoom in once the chart's date axis is fully on screen
var zone="full", ticking=false, HYST=8, MARGIN=16;
function bottomEdge(){ return readout.isConnected?readout.getBoundingClientRect().bottom:null; }
function checkZone(initial){
  var A=bottomEdge(); if(A===null) return;
  var VH=window.innerHeight||document.documentElement.clientHeight;
  if(initial){ zone=A<=VH-MARGIN?"focus":"full"; if(range!==zone) setRange(zone,false); return; }
  if(zone==="full"&&A<=VH-MARGIN){ zone="focus"; setRange("focus",true); }
  else if(zone==="focus"&&A>VH-MARGIN+HYST){ zone="full"; setRange("full",true); }
}
window.addEventListener("scroll",function(){
  if(!ticking){ ticking=true; window.requestAnimationFrame(function(){ ticking=false; checkZone(false); }); }
},{passive:true});

// data table
var tm=["2019-01","2022-05","2022-07","2023-01","2026-07"];
function table(){
var h="<table class='dt'><thead><tr><th>Policy group</th>"+tm.map(function(m){return "<th class='n'>"+ns.mo(ns.parseYM(m))+"</th>";}).join("")+"</tr></thead><tbody>";
TIERS.forEach(function(t){ h+="<tr><td>"+t.rank+". "+t.name+"</td>"+tm.map(function(m){return "<td class='n'>"+ns.f1(val(t.rank,m))+"</td>";}).join("")+"</tr>"; });
if(cty) h+="<tr><td>"+cty.name+" (selected county)</td>"+tm.map(function(m){return "<td class='n'>"+(cval(m)==null?"n/a":ns.f1(cval(m)))+"</td>";}).join("")+"</tr>";
document.getElementById("trend-table").innerHTML=h+"</tbody></table><p class='note'>Average road miles, weighted by women aged 15–44.</p>";
}
table();

draw();
checkZone(true);
ns.onResize(function(){ draw(); checkZone(false); });

// "your county": fetch its monthly values (first time only), then draw its line
ns.onCounty(function(f){
  cty=null; draw(); table(); checkZone(false);
  if(!f){ ns.status("#st-trend",""); return; }
  ns.status("#st-trend","Loading this county\u2019s monthly distances\u2026");
  ns.get("monthly").then(function(m){
    if(ns.county!==f) return;   // the reader moved on while it loaded
    var r=ns.countyRow(f), a=m.byFips[f];
    cty={name:r.label, vals:m.months.map(function(ym,i){ return {date:ns.parseYM(ym), ym:ym, v:a?a[i]:null}; })};
    ns.status("#st-trend",""); draw(); table(); checkZone(false);
  }).catch(function(e){
    console.error(e); ns.status("#st-trend","This county\u2019s monthly line could not load ("+e.message+").",true);
  });
});
};

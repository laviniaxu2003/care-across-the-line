/* VIEW C: linked county map + scatterplot, adapted from the team's Milestone 6 dashboard.
   x = change in road miles to the nearest clinic (May 2022 -> July 2026); y = OB-GYNs per 10,000
   women 15-44 (2023, square-root scale). Map: 3x3 categories of the same two measures.
   Geometry: us-atlas 3.0.1 counties-albers-10m (Census 2017 boundaries, pre-projected). */
window.CATL = window.CATL || {};
window.CATL.countyExplorer = function(rows, topo, head){
"use strict";
var ns=window.CATL;
var byFips={}; rows.forEach(function(d){ byFips[d.fips]=d; d.label=d.county+", "+d.state_abbr; });
var plotted=rows.filter(function(d){ return d.drive_miles_change!=null && d.obgyn_per_10k_women!=null; });
var feats=topojson.feature(topo, topo.objects.counties).features;
var stateMesh=topojson.mesh(topo, topo.objects.states, function(a,b){return a!==b;});
var nation=topojson.feature(topo, topo.objects.nation);
var st={metro:"all", hl:true, sel:null, hover:null, cell:null, peek:null};
var DIST=["≤0 mi",">0 to <100 mi","≥100 mi"], SUP=["0",">0 to 2.5",">2.5"];
/* plain-language names for the matrix: class 1 of supply is "no OB-GYN", class 3 is the best supplied */
var SUPL=["none","up to 2.5","over 2.5"];
var DIST_SAYS=["saw no increase in distance","gained less than 100 miles","gained at least 100 miles"];
var SUP_SAYS=["had no recorded OB-GYN","had up to 2.5 OB-GYNs per 10,000 women","had more than 2.5 OB-GYNs per 10,000 women"];
var BOTH=[3,1];   // the emphasised combination: at least 100 more miles and no OB-GYN
function color(d){ return d&&d.dist_class&&d.supply_class?"var(--b"+d.dist_class+(4-d.supply_class)+")":null; }
function inFilter(d){ return st.metro==="all" || (d.metro!=null && String(d.metro)===st.metro); }
function inCell(d){ return !st.cell || (d.dist_class===st.cell[0] && d.supply_class===st.cell[1]); }
function ctype(d){ return d.metro===1?"Metro":d.metro===0?"Nonmetro":"Unknown (no metro code)"; }

/* ---------------- map ---------------- */
var mapRoot=document.getElementById("county-map");
var msvg=d3.select(mapRoot).append("svg").attr("viewBox","0 0 975 610").attr("role","img")
  .attr("aria-label","County map of distance change and OB-GYN supply categories").attr("aria-describedby","cmap-d");
msvg.append("desc").attr("id","cmap-d").text("Counties colored by a 3 by 3 category: change in miles to the nearest abortion clinic and OB-GYNs per 10,000 women. Counts per category are in the legend below the map.");
var pat=msvg.append("defs").append("pattern").attr("id","hatch").attr("patternUnits","userSpaceOnUse")
  .attr("width",5).attr("height",5).attr("patternTransform","rotate(45)");
pat.append("rect").attr("width",5).attr("height",5).attr("fill","var(--chart-bg)");
pat.append("line").attr("x1",0).attr("y1",0).attr("x2",0).attr("y2",5).attr("stroke","var(--ink-3)").attr("stroke-width",1.4);
var path=d3.geoPath();
msvg.append("path").datum(nation).attr("d",path).attr("fill","var(--surface-2)");
var cpaths=msvg.append("g").selectAll("path").data(feats).join("path").attr("d",path)
  .attr("stroke","none").style("cursor","pointer");
msvg.append("path").datum(stateMesh).attr("d",path).attr("fill","none").attr("stroke","var(--chart-bg)")
  .attr("stroke-width",.9).attr("pointer-events","none");
var mapMark=msvg.append("g").attr("pointer-events","none");
function rowOf(f){ return byFips[String(f.id)]; }
function emph(d){ return !!d && st.hl && !st.cell && d.inc100_no_obgyn && inFilter(d) && !!color(d); }
function mapFill(){
  cpaths.attr("fill",function(f){ var d=rowOf(f), c=color(d); return c||"url(#hatch)"; })
    .attr("fill-opacity",function(f){ var d=rowOf(f); if(!d||!color(d)) return 1;
      if(!inFilter(d)||!inCell(d)) return .12;
      return st.hl && !st.cell ? (d.inc100_no_obgyn?1:.3) : 1; })
    .attr("stroke",function(f){ return emph(rowOf(f))?"var(--ink)":"none"; })
    .attr("stroke-width",function(f){ return emph(rowOf(f))?.6:0; })
    .filter(function(f){ return emph(rowOf(f)); }).raise();
}
function mapMarks(){
  var ids=[st.sel,st.hover].filter(Boolean);
  mapMark.selectAll("path").data(ids.map(function(id){return feats.filter(function(f){return String(f.id)===id;})[0];}).filter(Boolean))
    .join("path").attr("d",path).attr("fill","none").attr("stroke","var(--ink)")
    .attr("stroke-width",function(f){return String(f.id)===st.sel?2.6:1.6;});
}
cpaths.on("mousemove",function(e,f){
    var d=rowOf(f); st.hover=d?d.fips:null; mapMarks(); scatterMarks();
    ns.tip(e,d?tipHtml(d,true):"<div class='t'>"+(f.properties.name||"")+"</div>No county record in the data");
    if(!st.sel) details(d,"hovered");
  }).on("mouseleave",function(){ st.hover=null; mapMarks(); scatterMarks(); ns.hideTip(); if(!st.sel) details(null); })
  .on("click",function(e,f){ var d=rowOf(f); if(d) ns.selectCounty(d.fips===st.sel?null:d.fips); });

/* ---------------- scatter ---------------- */
var scRoot=document.getElementById("county-scatter");
var x,y,dots,marks,reg,delaunay,vis=[],SW,SH,SM;
/* The three reference lines on this plot (0 and 100 miles, 2.5 and 0 OB-GYNs) cut it into the same nine
   regions as the matrix. The cell you pick, hover, or the emphasised one by default is shaded here. */
function scatterRegion(){
  if(!reg||!x) return;
  var c=st.cell||st.peek||(st.hl?BOTH:null);
  if(!c){ reg.attr("display","none"); return; }
  var dc=c[0], sc=c[1];
  var xs=[[x(-240),x(0)],[x(0),x(100)],[x(100),x(800)]][dc-1];
  // supply class 1 is the zero line itself (counties with none sit exactly on it); drawn as a thin band along the axis
  var ys=sc===1?[y(0)-7,y(0)]:sc===2?[y(2.5),y(0)]:[y(80),y(2.5)];
  var picked=!!st.cell, peek=!st.cell&&!!st.peek;
  reg.attr("display",null).attr("x",xs[0]).attr("width",xs[1]-xs[0]).attr("y",ys[0]).attr("height",ys[1]-ys[0])
    .attr("fill","var(--b"+dc+(4-sc)+")").attr("fill-opacity",picked?.3:peek?.22:.16)
    .attr("stroke","var(--ink)").attr("stroke-width",picked?2:1.4).attr("stroke-dasharray",picked?null:"5 3");
}
function drawScatter(){
  scRoot.innerHTML="";
  SW=ns.width(scRoot); var narrow=SW<480; SH=Math.max(300,Math.min(440,Math.round(SW*0.78)));
  SM={t:34,r:12,b:50,l:narrow?44:54};
  x=d3.scaleLinear().domain([-240,800]).range([SM.l,SW-SM.r]);
  y=d3.scaleSqrt().domain([0,80]).range([SH-SM.b,SM.t]);
  var svg=d3.select(scRoot).append("svg").attr("viewBox","0 0 "+SW+" "+SH).attr("role","img")
    .attr("aria-label","Scatterplot of county distance change against OB-GYN supply").attr("aria-describedby","csc-d");
  svg.append("desc").attr("id","csc-d").text(head.overlap.scatter_eligible+" counties. Counties with an increase of at least 100 miles and no OB-GYN are highlighted: "+head.overlap.inc100_no_obgyn+" of them.");
  svg.append("g").attr("transform","translate(0,"+(SH-SM.b)+")")
    .call(d3.axisBottom(x).tickValues(narrow?[-200,0,200,400,600,800]:[-200,-100,0,100,200,300,400,500,600,700,800]).tickSizeOuter(0))
    .call(function(a){ a.selectAll("text").attr("font-size",11).attr("fill","var(--ink-2)"); a.selectAll("line,path").attr("stroke","var(--rule)"); });
  svg.append("g").attr("transform","translate("+SM.l+",0)")
    .call(d3.axisLeft(y).tickValues([0,1,2.5,5,10,20,40,80]).tickFormat(d3.format("~g")).tickSize(-(SW-SM.l-SM.r)))
    .call(function(a){ a.select(".domain").remove(); a.selectAll("line").attr("stroke","var(--rule)").attr("stroke-opacity",.6);
      a.selectAll("text").attr("font-size",11).attr("fill","var(--ink-2)"); });
  svg.append("text").attr("x",(SM.l+SW-SM.r)/2).attr("y",SH-12).attr("text-anchor","middle").attr("font-size",11.5)
    .attr("fill","var(--ink-2)").text(narrow?"change in miles, May 2022 → Jul 2026":"change in road miles to nearest clinic, May 2022 → Jul 2026");
  svg.append("text").attr("x",4).attr("y",12).attr("font-size",11).attr("fill","var(--ink-2)")
    .text(narrow?"OB-GYNs per 10k women, 2023 (sqrt scale)":"OB-GYNs per 10k women 15–44, 2023 (square-root scale)");
  [[0,"no change","end",-4],[100,"+100 mi","start",4]].forEach(function(r){
    svg.append("line").attr("x1",x(r[0])).attr("x2",x(r[0])).attr("y1",SM.t-6).attr("y2",SH-SM.b)
      .attr("stroke","var(--ink-3)").attr("stroke-dasharray","4 3");
    svg.append("text").attr("x",x(r[0])+r[3]).attr("y",SM.t-8).attr("text-anchor",r[2]).attr("font-size",10.5).attr("fill","var(--ink-3)").text(r[1]);
  });
  svg.append("line").attr("x1",SM.l).attr("x2",SW-SM.r).attr("y1",y(2.5)).attr("y2",y(2.5))
    .attr("stroke","var(--ink-3)").attr("stroke-dasharray","2 3").attr("stroke-opacity",.7);
  reg=svg.append("rect").attr("pointer-events","none").attr("display","none");   // the matrix cell, drawn as a region of this plot
  dots=svg.append("g");
  marks=svg.append("g").attr("pointer-events","none");
  var over=svg.append("rect").attr("x",SM.l).attr("y",SM.t).attr("width",SW-SM.l-SM.r).attr("height",SH-SM.t-SM.b)
    .attr("fill","transparent");
  function find(e){ if(!delaunay||!vis.length) return null; var p=d3.pointer(e); var i=delaunay.find(p[0],p[1]);
    var d=vis[i]; return Math.hypot(x(d.drive_miles_change)-p[0],y(d.obgyn_per_10k_women)-p[1])<14?d:null; }
  // hover previews a county; clicking a dot does not select (selection is made on the map or by search).
  // pointerdown lets a touch tap preview too; a touch preview stays until the next tap rather than vanishing on lift.
  over.on("pointermove pointerdown",function(e){ var d=find(e); st.hover=d?d.fips:null; mapMarks(); scatterMarks();
      if(d){ ns.tip(e,tipHtml(d,false)); if(!st.sel) details(d,"hovered"); } else { ns.hideTip(); if(!st.sel) details(null); } })
    .on("pointerleave",function(e){ if(e.pointerType==="touch") return;
      st.hover=null; mapMarks(); scatterMarks(); ns.hideTip(); if(!st.sel) details(null); });
  scatterDots();
}
function scatterDots(){
  vis=plotted.filter(function(d){return inFilter(d);});
  // highlighted subset drawn last so it sits on top
  vis.sort(function(a,b){ return (st.hl?(a.inc100_no_obgyn-b.inc100_no_obgyn):0) || (inCell(a)-inCell(b)); });
  delaunay=d3.Delaunay.from(vis,function(d){return x(d.drive_miles_change);},function(d){return y(d.obgyn_per_10k_women);});
  dots.selectAll("circle").data(vis,function(d){return d.fips;}).join("circle")
    .attr("cx",function(d){return x(d.drive_miles_change);}).attr("cy",function(d){return y(d.obgyn_per_10k_women);})
    .attr("r",function(d){ return st.hl&&!st.cell&&d.inc100_no_obgyn?3.4:2.6; })
    // the emphasised group wears the map's own colour for it (the bivariate "both barriers" cell), not a second palette
    .attr("fill",function(d){ if(st.cell) return inCell(d)?color(d):"var(--dot)";
      return st.hl&&d.inc100_no_obgyn?color(d):"var(--dot)"; })
    // counties with no OB-GYN all sit on the zero line; partial opacity lets overlapping dots build up so density shows
    .attr("fill-opacity",function(d){ var z=d.obgyn===0?.55:1;
      if(st.cell) return inCell(d)?.9*z:.08;
      return st.hl? (d.inc100_no_obgyn?.95*z:.1) : .35; })
    .attr("stroke",function(d){ if(st.cell) return inCell(d)?"var(--ink)":"none";
      return st.hl&&d.inc100_no_obgyn?"var(--chart-bg)":"none"; })
    .attr("stroke-width",function(d){ return !st.cell&&st.hl&&d.inc100_no_obgyn?.6:.4; });
  scatterRegion(); scatterMarks();
}
function scatterMarks(){
  if(!marks) return;
  var ids=[st.sel,st.hover].filter(function(id){ var d=byFips[id]; return d&&d.drive_miles_change!=null&&d.obgyn_per_10k_women!=null; });
  marks.selectAll("circle").data(ids).join("circle")
    .attr("cx",function(id){return x(byFips[id].drive_miles_change);}).attr("cy",function(id){return y(byFips[id].obgyn_per_10k_women);})
    .attr("r",function(id){return id===st.sel?7:6;}).attr("fill","none").attr("stroke","var(--ink)")
    .attr("stroke-width",function(id){return id===st.sel?2.4:1.5;});
}

/* ---------------- shared pieces ---------------- */
function v(n,f,suf){ return n==null?"not available":(f||ns.fmt)(n)+(suf||""); }
function tipHtml(d,clickable){
  return "<div class='t'>"+d.county+", "+d.state+"</div>"+
    "<span class='k'>miles, May 2022 → Jul 2026</span> "+v(d.drive_miles_may2022,ns.f1)+" → "+v(d.drive_miles_jul2026,ns.f1)+"<br>"+
    "<span class='k'>change</span> "+v(d.drive_miles_change,d3.format("+,.1f"))+" mi<br>"+
    "<span class='k'>OB-GYNs 2023</span> "+v(d.obgyn)+" ("+v(d.obgyn_per_10k_women,d3.format(",.2f"))+" per 10k)<br>"+
    (clickable?"<span class='k'>click to keep details</span>":"");
}
function details(d,tag){
  var el=document.getElementById("county-details");
  if(!d){
    el.innerHTML="<h4>Pick a county</h4>"+
      "<p class='counts' style='margin:2px 0 0'>Click a county on the map, or search by name, to see its own figures here. Hovering a dot or a county previews it.</p>";
    return; }
  var cat=d.dist_class&&d.supply_class?("Distance change "+DIST[d.dist_class-1]+"; OB-GYN supply "+SUP[d.supply_class-1]+" per 10k"):"Not in a map category: a plotted value is missing";
  el.innerHTML="<h4>"+d.county+", "+d.state+" <span class='flag' style='margin:0 0 0 6px;vertical-align:middle'>"+tag+"</span></h4><dl>"+
    "<dt>Road miles to nearest clinic, May 2022</dt><dd>"+v(d.drive_miles_may2022,ns.f1)+"</dd>"+
    "<dt>Road miles, July 2026</dt><dd>"+v(d.drive_miles_jul2026,ns.f1)+"</dd>"+
    "<dt>Change</dt><dd>"+v(d.drive_miles_change,d3.format("+,.1f"),' mi')+"</dd>"+
    "<dt>Nearest clinic is in (Jul 2026)</dt><dd>"+(d.nearest_provider_state||"not available")+"</dd>"+
    "<dt>OB-GYNs, 2023</dt><dd>"+v(d.obgyn)+"</dd>"+
    "<dt>OB-GYNs per 10,000 women 15–44</dt><dd>"+v(d.obgyn_per_10k_women,d3.format(",.2f"))+"</dd>"+
    "<dt>Hospitals with obstetric care, 2023</dt><dd>"+v(d.ob_hospitals)+"</dd>"+
    "<dt>Women aged 15–44</dt><dd>"+v(d.women_15_44)+"</dd>"+
    "<dt>County type</dt><dd>"+ctype(d)+(d.rural_urban_code!=null?" (USDA code "+d.rural_urban_code+")":"")+"</dd>"+
    "</dl><p class='note' style='margin-top:8px'>"+cat+"</p>";
}
function select(fips){
  st.sel=fips; mapMarks(); scatterMarks();
  details(fips?byFips[fips]:null,"selected");
}

/* The matrix: the legend of the nine regions, and the control that isolates one of them. Counts and shares are of the
   counties in view (they follow the county-type filter); the sentence under it is built from the same selection. */
var refocus=null;
function cellCount(dc,sc){ return plotted.filter(function(d){return inFilter(d)&&d.dist_class===dc&&d.supply_class===sc;}).length; }
function matrix(){
  var el=d3.select("#county-matrix"); el.html("");
  var inView=plotted.filter(inFilter).length;
  el.append("p").attr("class","selnote").attr("id","county-note").attr("aria-live","polite");   // above the grid, next to the map it describes
  var m=el.append("div").attr("class","matrix").attr("role","group").attr("aria-label","Pick a combination of added distance and OB-GYN supply");
  m.append("div").attr("class","ay").text("OB-GYNs per 10,000 women, 2023");
  [3,2,1].forEach(function(sc){
    m.append("div").attr("class","rl").text(SUPL[sc-1]);
    [1,2,3].forEach(function(dc){
      var n=cellCount(dc,sc);
      var on=!!st.cell&&st.cell[0]===dc&&st.cell[1]===sc;
      var both=dc===BOTH[0]&&sc===BOTH[1];
      // the bivariate cells keep their light-mode colours in dark mode too, so the label ink is fixed:
      // white on the three darkest cells, near-black elsewhere
      var dark=(dc===3&&sc===1)||(dc===2&&sc===1)||(dc===3&&sc===2);
      // d3 removes an attribute set to null, so coerce: a toggle button must always expose aria-pressed
      var b=m.append("button").attr("type","button").attr("class","cell"+(both&&st.hl&&!st.cell?" emph":"")+(both?" both":""))
        .attr("aria-pressed",on?"true":"false")
        .attr("aria-label","Distance change "+DIST[dc-1]+", OB-GYN supply "+SUP[sc-1]+" per 10,000 women: "+n+" counties, "+
          (inView?Math.round(100*n/inView):0)+" percent of those in view")
        .style("background","var(--b"+dc+(4-sc)+")").style("color",dark?"var(--on-bivar-light)":"var(--on-bivar-dark)")
        .on("click",function(){ st.cell=on?null:[dc,sc]; st.peek=null; refocus=[dc,sc]; refresh(); })
        .on("pointerenter",function(){ if(!st.cell){ st.peek=[dc,sc]; scatterRegion(); } })
        .on("pointerleave",function(){ if(st.peek){ st.peek=null; scatterRegion(); } })
        .on("focus",function(){ if(!st.cell){ st.peek=[dc,sc]; scatterRegion(); } })
        .on("blur",function(){ if(st.peek){ st.peek=null; scatterRegion(); } });
      if(refocus&&refocus[0]===dc&&refocus[1]===sc){ refocus=null; b.node().setAttribute("data-refocus","1"); }
      b.append("span").attr("class","n").text(ns.fmt(n));
      b.append("span").attr("class","p").text((inView?(100*n/inView<1&&n>0?"<1":Math.round(100*n/inView)):0)+"%");
    });
  });
  m.append("div").attr("class","sp");
  DIST.forEach(function(t){ m.append("div").attr("class","cl").text(t); });
  m.append("div").attr("class","ax").text("Change in road miles to the nearest clinic, May 2022 → July 2026");
  selNote();
  var rf=m.select("[data-refocus]"); if(!rf.empty()){ rf.attr("data-refocus",null); rf.node().focus({preventScroll:true}); }   // keep keyboard focus on the cell just used
}
/* the selected (or emphasised) combination, in plain words, with its live count */
function selNote(){
  var p=d3.select("#county-note"); if(p.empty()) return;
  var c=st.cell||(st.hl?BOTH:null);
  if(!c){ p.html("Click a cell to isolate a combination on the map and in the scatterplot."); return; }
  var n=cellCount(c[0],c[1]);
  var who=st.metro==="all"?"":(st.metro==="1"?" (metro counties only)":" (nonmetro counties only)");
  var s="<b>"+ns.fmt(n)+"</b> counties that "+DIST_SAYS[c[0]-1]+" and "+SUP_SAYS[c[1]-1]+" in 2023"+who+".";
  var h=(st.cell?"<span class='lbl'>Showing</span> ":"<span class='lbl'>Emphasized</span> ")+s;
  if(st.cell) h+=" <button type='button' class='linkish' id='cell-clear'>Show all</button>";
  p.html(h);
  var cl=document.getElementById("cell-clear"); if(cl) cl.onclick=function(){ st.cell=null; refresh(); };
}
function counts(){
  var el=document.getElementById("county-counts"); if(!el) return;
  el.innerHTML=st.metro==="all"?"":"Connecticut&rsquo;s 8 counties have no metro code and appear only under All.";
  el.hidden=st.metro==="all";
}
function refresh(){ mapFill(); scatterDots(); matrix(); counts(); }

/* controls */
d3.selectAll("#ctype button").on("click",function(){
  st.metro=this.dataset.metro;
  d3.selectAll("#ctype button").attr("aria-pressed",function(){return this.dataset.metro===st.metro;});
  refresh();
});
d3.select("#hl-toggle").on("change",function(){ st.hl=this.checked; refresh(); });
var list=d3.select("#county-list");
rows.slice().sort(function(a,b){return d3.ascending(a.label,b.label);}).forEach(function(d){ list.append("option").attr("value",d.label); });
ns.countyReady();
function doSearch(){
  var q=this.value.trim().toLowerCase(); if(!q) return;
  var d=ns.matchCounty(q);
  if(d){ ns.selectCounty(d.fips); }
  else document.getElementById("county-details").innerHTML="<p class='counts' style='margin:0'>No county matches “"+this.value+"”. Try the form “Hinds, MS”.</p>";
}
d3.select("#county-search").on("change",doSearch).on("keydown",function(e){ if(e.key==="Enter"){ e.preventDefault(); doSearch.call(this); } });
d3.select("#county-reset").on("click",function(){
  st={metro:"all",hl:true,sel:null,hover:null,cell:null};
  d3.selectAll("#ctype button").attr("aria-pressed",function(){return this.dataset.metro==="all";});
  document.getElementById("hl-toggle").checked=true; document.getElementById("county-search").value="";
  ns.selectCounty(null); select(null); refresh();
});

drawScatter(); refresh(); mapMarks(); details(null);
ns.onResize(function(){ drawScatter(); scatterMarks(); });
// the shared selection drives st.sel
ns.onCounty(function(f){
  select(f&&byFips[f]?f:null);
  document.getElementById("county-search").value=f&&byFips[f]?byFips[f].label:"";
});
};

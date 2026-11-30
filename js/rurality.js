/* VIEW C2: share of counties with no OB-GYN (2023), restrictive (ranks 1-2) vs protective (ranks 6-7) states,
   within metro and nonmetro counties. Paired dots on a common 0-100% scale; denominators in the table.
   The segment between each pair is the finding: it is drawn as a small road with a measurement bracket and its
   length in percentage points. A dashed outline repeats the metro gap's length on the nonmetro row, starting from that
   row's own protective dot, so the two gaps can be compared by eye despite their different starting positions. */
window.CATL = window.CATL || {};
window.CATL.rurality = function(rows, sel){
"use strict";
var ns=window.CATL;
var root=document.querySelector(sel);
var TYPES=["Metro","Nonmetro"];
var R12="Ranks 1-2 (most restrictive)", R67="Ranks 6-7 (most protective)";
// the data's own group labels, spelled out (the exact definitions are unchanged: ranks 1-2 and 6-7)
var NAME={}; NAME[R12]="Most and Very Restrictive states"; NAME[R67]="Very and Most Protective states";
var SHORT={}; SHORT[R12]="restrictive"; SHORT[R67]="protective";
function get(t,g){ return rows.filter(function(d){return d.county_type===t&&d.policy_group===g;})[0]; }
// percentage-point gap, restrictive minus protective, from the unrounded shares
var GAP={}; TYPES.forEach(function(t){ GAP[t]=get(t,R12).pct_no_obgyn-get(t,R67).pct_no_obgyn; });
var pp=function(v){ return v.toFixed(1); };

function draw(){
  root.innerHTML="";
  var W=ns.width(root), narrow=W<560, rowH=76, M={t:12,r:narrow?22:40,b:42,l:narrow?78:104}, H=M.t+TYPES.length*rowH+M.b;
  var x=d3.scaleLinear().domain([0,100]).range([M.l,W-M.r]);
  // key, as HTML so it wraps; the dashed item explains the outline on the second row
  var key=d3.select(root).append("div").attr("class","legend");
  [["var(--pol-7)",NAME[R67]],["var(--pol-1)",NAME[R12]]].forEach(function(e){
    key.append("span").html("<i class='sw dot' style='background:"+e[0]+"'></i>"+e[1]); });
  key.append("span").html("<i class='sw' style='background:none;border:1.5px dashed var(--ink-2);width:20px;height:11px;border-radius:6px'></i>The metro gap, repeated for comparison");
  var svg=d3.select(root).append("svg").attr("viewBox","0 0 "+W+" "+H).attr("role","img").attr("aria-labelledby","rur-t rur-d");
  svg.append("title").attr("id","rur-t").text("Share of counties with no OB-GYN, by county type and policy group, with the gap in percentage points");
  svg.append("desc").attr("id","rur-d").text(TYPES.map(function(t){
    return t+": "+get(t,R12).pct_no_obgyn.toFixed(1)+"% in "+NAME[R12]+" versus "+get(t,R67).pct_no_obgyn.toFixed(1)+"% in "+NAME[R67]+
      ", a gap of "+pp(GAP[t])+" percentage points"; }).join(". "));
  svg.append("g").attr("transform","translate(0,"+(H-M.b)+")")
    .call(d3.axisBottom(x).tickValues([0,20,40,60,80,100]).tickFormat(function(v){return v+"%";}).tickSize(-(H-M.b-M.t+4)))
    .call(function(a){ a.select(".domain").remove(); a.selectAll("line").attr("stroke","var(--rule)");
      a.selectAll("text").attr("font-size",11.5).attr("fill","var(--ink-2)"); });
  TYPES.forEach(function(t,i){
    var yy=M.t+i*rowH+46, a=get(t,R67), b=get(t,R12), xa=x(a.pct_no_obgyn), xb=x(b.pct_no_obgyn);
    svg.append("text").attr("x",M.l-14).attr("y",yy+4).attr("text-anchor","end").attr("font-size",13).attr("fill","var(--ink)").text(t);
    // the reference gap: the first row's length, laid on this row from its own protective dot
    if(i>0){
      var gx=x(a.pct_no_obgyn+GAP[TYPES[0]]);
      svg.append("rect").attr("x",Math.min(xa,gx)).attr("y",yy-10).attr("width",Math.abs(gx-xa)).attr("height",20).attr("rx",10)
        .attr("fill","none").attr("stroke","var(--ink-2)").attr("stroke-width",1.3).attr("stroke-dasharray","4 3").attr("pointer-events","none");
    }
    // the gap as a small road: a bar with a dashed centre line, and a measurement bracket over it
    var gapTip=function(e){ ns.tip(e,"<div class='t'>"+t+" counties</div>"+pp(GAP[t])+" percentage points more likely to have no OB-GYN in "+
      SHORT[R12]+" states than in "+SHORT[R67]+" states<br><span class='k'>"+pp(b.pct_no_obgyn)+"% against "+pp(a.pct_no_obgyn)+"%</span>"); };
    var road=svg.append("g").on("mousemove",gapTip).on("mouseleave",ns.hideTip);
    road.append("rect").attr("x",xa).attr("y",yy-4).attr("width",xb-xa).attr("height",8).attr("fill","var(--ink-3)").attr("fill-opacity",.5);
    road.append("line").attr("x1",xa).attr("x2",xb).attr("y1",yy).attr("y2",yy).attr("stroke","var(--chart-bg)").attr("stroke-width",1.4).attr("stroke-dasharray","6 5");
    svg.append("path").attr("d","M"+xa+","+(yy-16)+"V"+(yy-22)+"H"+xb+"V"+(yy-16)).attr("fill","none").attr("stroke","var(--ink)").attr("stroke-width",1.5);
    svg.append("text").attr("x",(xa+xb)/2).attr("y",yy-29).attr("text-anchor","middle").attr("font-size",14).attr("font-weight",600).attr("fill","var(--ink)")
      .text("+"+pp(GAP[t])+" points");
    [[a,"var(--pol-7)",xa],[b,"var(--pol-1)",xb]].forEach(function(p){
      svg.append("circle").attr("cx",p[2]).attr("cy",yy).attr("r",7.5).attr("fill",p[1])
        .attr("stroke","var(--chart-bg)").attr("stroke-width",2)
        .on("mousemove",function(e){ ns.tip(e,"<div class='t'>"+t+", "+NAME[p[0].policy_group]+"</div>"+
          p[0].n_no_obgyn+" of "+p[0].n_counties+" counties ("+p[0].pct_no_obgyn.toFixed(1)+"%) had no OB-GYN in 2023"); })
        .on("mouseleave",ns.hideTip);
      svg.append("text").attr("x",p[2]).attr("y",yy+25).attr("text-anchor","middle").attr("font-size",11.5).attr("fill","var(--ink-2)")
        .text(p[0].pct_no_obgyn.toFixed(1)+"%");
    });
  });
}
var h="<table class='dt'><thead><tr><th>County type</th><th>Policy group</th><th class='n'>Counties with OB-GYN data</th><th class='n'>No OB-GYN</th><th class='n'>Share</th></tr></thead><tbody>";
rows.forEach(function(d){ h+="<tr><td>"+d.county_type+"</td><td>"+NAME[d.policy_group]+" ("+d.policy_group.replace(/ \(.*/,"")+")</td><td class='n'>"+ns.fmt(d.n_counties)+"</td><td class='n'>"+ns.fmt(d.n_no_obgyn)+"</td><td class='n'>"+d.pct_no_obgyn.toFixed(1)+"%</td></tr>"; });
document.getElementById("rural-table").innerHTML=h+"</tbody></table><p class='note'>Gap, restrictive minus protective: "+TYPES.map(function(t){return t+" "+pp(GAP[t])+" percentage points";}).join("; ")+". Every county in these groups has a metro code. Connecticut&rsquo;s legacy counties, which lack one, are in policy rank 5 and so are not part of this comparison. Alaska&rsquo;s Valdez-Cordova has no OB-GYN data and is excluded.</p>";
// the interpretation sentence takes its numbers from the same rows
var gm=document.getElementById("gap-metro"), gn=document.getElementById("gap-nonmetro");
if(gm) gm.textContent=pp(GAP.Metro); if(gn) gn.textContent=pp(GAP.Nonmetro);
draw();
ns.onResize(draw);

// "your county": which row it falls in, and whether it had an OB-GYN in 2023
var cl=document.createElement("p"); cl.className="counts"; cl.hidden=true; root.insertAdjacentElement("afterend",cl);
ns.onCounty(function(f){
  var d=ns.countyRow(f);
  cl.hidden=!d; if(!d){ cl.textContent=""; return; }
  var s=d.county+(d.metro===1?" is a metro county":d.metro===0?" is a nonmetro county":" has no metro code, so it is in neither row");
  s+=d.obgyn==null?"; its 2023 OB-GYN data are not available.":d.obgyn>0?", and it had an OB-GYN in 2023.":", and it had no OB-GYN in 2023.";
  cl.textContent=s;
});
};

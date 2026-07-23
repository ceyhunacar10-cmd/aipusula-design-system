"use client";
import { Card } from "@/components/card";

export default function ThreatTimeline(){
return <Card className="text-white">
<h3 className="font-bold">THREAT TIMELINE</h3>
<div className="mt-6 flex h-32 items-end gap-2">
{[40,70,50,90,60,100,75].map((x,i)=>
<div key={i} className="flex-1 rounded bg-cyan-400/50" style={{height:`${x}%`}}/>
)}
</div>
</Card>
}

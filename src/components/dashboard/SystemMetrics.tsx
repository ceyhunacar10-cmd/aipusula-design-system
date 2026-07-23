"use client";
import { Card } from "@/components/card";

const metrics=[
["CPU","24%"],
["MEMORY","54%"],
["DISK","1.6 TB/s"],
["LATENCY","12.6 ms"],
["PACKET LOSS","0.01%"]
];

export default function SystemMetrics(){
return <div className="grid grid-cols-5 gap-4">
{metrics.map(([a,b])=>
<Card key={a} className="text-white">
<p className="text-xs text-gray-400">{a}</p>
<p className="mt-3 text-2xl text-cyan-400">{b}</p>
</Card>
)}
</div>
}

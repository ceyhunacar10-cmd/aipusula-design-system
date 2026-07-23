"use client";

import { Card } from "@/components/card";

interface Props {
 title:string;
 value:string;
 color?:string;
}

export default function StatCard({
 title,
 value,
 color="text-cyan-400"
}:Props){

return (

<Card className="relative overflow-hidden">

<p className="text-xs tracking-wider text-gray-400">
{title}
</p>

<h2 className={`mt-4 text-4xl font-bold ${color}`}>
{value}
</h2>

<div className="mt-5 flex h-8 gap-1">

{[30,45,60,80,55,90].map((x,i)=>(
<div
key={i}
className="flex-1 rounded bg-cyan-400/40"
style={{height:`${x}%`}}
/>
))}

</div>

</Card>

);

}

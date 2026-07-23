"use client";

import { Card } from "@/components/card";
import { threatLocations as attacks } from "@/data/dashboard";

export default function ThreatMap(){

return (

<Card className="text-white">

<div className="flex justify-between">
<h3 className="text-sm font-bold">
LIVE CYBER THREAT MAP
</h3>

<span className="text-xs text-green-400">
● LIVE
</span>

</div>


<div className="relative mt-5 h-[380px] overflow-hidden rounded-xl bg-[#020817]">


<div
className="absolute inset-0 opacity-20"
style={{
backgroundImage:
"linear-gradient(#00d4ff22 1px,transparent 1px),linear-gradient(90deg,#00d4ff22 1px,transparent 1px)",
backgroundSize:"45px 45px"
}}
/>


<div className="absolute inset-0 flex items-center justify-center">

<div className="text-8xl opacity-20">
🌍
</div>

</div>



{attacks.map((a)=>(

<div
key={a.country}
className="absolute"
style={{
left:a.x,
top:a.y
}}
>

<div className="h-4 w-4 rounded-full bg-red-500 shadow-[0_0_25px_red] animate-pulse"/>

<p className="text-xs text-red-300">
{a.country}
</p>

</div>

))}


</div>


</Card>

);

}

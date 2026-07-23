"use client";

import { Card } from "@/components/card";

export default function AIConsole(){

return (

<div className="space-y-4">


<Card className="text-white">

<div className="flex justify-between">

<h3 className="text-sm font-bold">
NOTIFICATIONS
</h3>

<span className="text-red-400">
7
</span>

</div>


<div className="mt-4 space-y-3">


<div className="rounded-lg border border-red-400/20 bg-red-500/10 p-3">

<p className="text-xs text-red-400">
CRITICAL
</p>

<p>
DDoS Attack Detected
</p>

</div>


<div className="rounded-lg border border-orange-400/20 bg-orange-500/10 p-3">

<p className="text-xs text-orange-400">
HIGH
</p>

<p>
Brute Force Attempt
</p>

</div>


<div className="rounded-lg border border-yellow-400/20 bg-yellow-500/10 p-3">

<p className="text-xs text-yellow-400">
MEDIUM
</p>

<p>
SQL Injection Attempt
</p>

</div>


</div>

</Card>



<Card className="text-white">

<div className="flex justify-between">

<h3 className="text-sm font-bold">
AI ASSISTANT
</h3>

<span className="text-green-400">
ONLINE
</span>

</div>


<p className="mt-5 text-gray-300">
Abnormal network traffic detected.
AI analysis running.
</p>


<button className="mt-5 w-full rounded-lg border border-cyan-400/30 bg-cyan-400/10 py-2 text-cyan-300">
RUN ANALYSIS
</button>


</Card>



<Card className="text-white">

<h3 className="text-sm font-bold">
RISK SCORE
</h3>


<div className="mt-5 flex justify-center">

<div className="flex h-32 w-32 items-center justify-center rounded-full border-8 border-cyan-400/40 text-3xl font-bold text-cyan-400">

93%

</div>

</div>


</Card>



</div>

);

}

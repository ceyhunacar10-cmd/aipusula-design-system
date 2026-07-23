"use client";

export default function Topbar(){

return (

<header className="flex h-16 items-center justify-between rounded-xl border border-white/10 bg-[#071426] px-6 text-white">


<div className="rounded-lg border border-white/10 bg-black/20 px-5 py-2 text-sm text-gray-400">
Search commands... Ctrl + K
</div>


<div className="flex items-center gap-6 text-sm">

<span className="text-green-400">
● LIVE
</span>

<span className="text-gray-300">
12:45:30 UTC
</span>

<span>
🔔
</span>

<div className="rounded-full border border-cyan-400/30 px-3 py-1 text-cyan-300">
AI
</div>


</div>


</header>

);

}

"use client";

const items = [
"Dashboard",
"Threat Center",
"AI Assistant",
"Analytics",
"Assets",
"Network Monitor",
"Incidents",
"Reports",
"Case Management",
"Settings"
];

export default function Sidebar(){

return (

<aside className="fixed left-0 top-0 h-screen w-64 border-r border-cyan-500/10 bg-[#020817] p-5 text-white">

<div className="mb-10">
<h1 className="text-2xl font-black tracking-[5px] text-cyan-400">
AIPUSULA
</h1>

<p className="mt-2 text-[10px] text-gray-500">
DIGITAL INTELLIGENCE PLATFORM
</p>
</div>


<nav className="space-y-2">

{items.map((item,index)=>(

<div
key={item}
className={`
flex items-center gap-3 rounded-lg px-4 py-3 text-sm transition
${
index===0
?
"border border-cyan-400/30 bg-cyan-400/10 text-cyan-300 shadow-[0_0_20px_rgba(0,212,255,.15)]"
:
"text-gray-400 hover:bg-white/5 hover:text-white"
}
`}
>

<span className="h-2 w-2 rounded-full bg-cyan-400/70"/>

{item}

</div>

))}

</nav>


<div className="absolute bottom-5 left-5 right-5 rounded-xl border border-green-400/20 bg-green-400/5 p-4">

<p className="text-xs text-gray-400">
SYSTEM STATUS
</p>

<p className="mt-2 font-bold text-green-400">
● SECURE
</p>

<p className="text-xs text-gray-500">
All Systems Operational
</p>

</div>


</aside>

);

}

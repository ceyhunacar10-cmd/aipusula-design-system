import Sidebar from "@/components/dashboard/Sidebar";
import Topbar from "@/components/dashboard/Topbar";
import StatCard from "@/components/dashboard/StatCard";
import ThreatMap from "@/components/dashboard/ThreatMap";
import AIConsole from "@/components/dashboard/AIConsole";
import ThreatTimeline from "@/components/dashboard/ThreatTimeline";
import AttackFlow from "@/components/dashboard/AttackFlow";
import RecentThreats from "@/components/dashboard/RecentThreats";
import ThreatReplay from "@/components/dashboard/ThreatReplay";
import AssetTopology from "@/components/dashboard/AssetTopology";
import SystemMetrics from "@/components/dashboard/SystemMetrics";
import { dashboardStats } from "@/data/dashboard";

export default function Home() {

return (
<main className="min-h-screen bg-[#020817] text-white">

<Sidebar />

<section className="ml-64 p-6">

<Topbar />

<div className="mt-6 grid grid-cols-5 gap-4">

{dashboardStats.map((item)=>(
<StatCard
key={item.title}
title={item.title}
value={item.value}
/>
))}

</div>


<div className="mt-6 grid grid-cols-4 gap-4">

<div className="col-span-3">
<ThreatMap />
</div>

<AIConsole />

</div>


<div className="mt-6 grid grid-cols-2 gap-4">
<ThreatTimeline />
<AttackFlow />
</div>


<div className="mt-6 grid grid-cols-3 gap-4">
<RecentThreats />
<ThreatReplay />
<AssetTopology />
</div>


<div className="mt-6">
<SystemMetrics />
</div>


</section>

</main>
);

}

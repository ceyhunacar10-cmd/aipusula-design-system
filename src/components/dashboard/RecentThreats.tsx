"use client";
import { Card } from "@/components/card";

export default function RecentThreats(){
return <Card className="text-white">
<h3 className="font-bold">RECENT THREATS</h3>
<div className="mt-5 space-y-3">
<p className="text-red-400">CRITICAL - DDoS Attack</p>
<p className="text-orange-400">HIGH - Brute Force</p>
<p className="text-yellow-400">MEDIUM - SQL Injection</p>
</div>
</Card>
}

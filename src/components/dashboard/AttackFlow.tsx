"use client";
import { Card } from "@/components/card";

export default function AttackFlow(){
return <Card className="text-white">
<h3 className="font-bold">REAL-TIME ATTACK FLOW</h3>
<div className="mt-10 flex justify-center gap-8">
<div className="rounded-full border border-red-500 p-5">SOURCE</div>
<div className="text-cyan-400 text-3xl">→</div>
<div className="rounded-full border border-cyan-400 p-5">AI</div>
<div className="text-cyan-400 text-3xl">→</div>
<div className="rounded-full border border-green-400 p-5">BLOCK</div>
</div>
</Card>
}

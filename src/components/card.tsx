"use client";

import React, { forwardRef } from "react";
import { motion } from "framer-motion";
import { motionTokens } from "@/tokens/motion";

export interface CardProps extends React.ComponentProps<typeof motion.div> {
  children?: React.ReactNode;
  className?: string;
}

const Card = forwardRef<HTMLDivElement, CardProps>(
(
{
children,
className = "",
...props
},
ref
) => {

return (
<motion.div
ref={ref}
initial={{ opacity: 0, y: 10 }}
animate={{ opacity: 1, y: 0 }}
whileHover={{ scale: motionTokens.scale.hover }}
transition={{
duration: motionTokens.duration.normal,
ease: motionTokens.ease.standard
}}
className={`flex flex-col rounded-xl border border-white/10 bg-white/5 p-6 ${className}`}
{...props}
>
{children}
</motion.div>
);

}
);

Card.displayName = "Card";

export { Card };

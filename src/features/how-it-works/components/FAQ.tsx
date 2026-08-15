"use client";

import { motion } from "framer-motion";
import { faqs } from "@/features/how-it-works/data/faqs";

export function FAQ() {
  return (
    <div className="space-y-3 pt-4">
      {faqs.map((faq, i) => (
        <motion.div
          key={faq.q}
          initial={{ opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.05, duration: 0.3 }}
          className="border border-ink/10 rounded-[10px] p-4 bg-white"
        >
          <p className="font-heading text-sm font-bold text-ink">{faq.q}</p>
          <p className="font-heading text-sm text-ink-light mt-1.5 leading-relaxed">{faq.a}</p>
        </motion.div>
      ))}
    </div>
  );
}

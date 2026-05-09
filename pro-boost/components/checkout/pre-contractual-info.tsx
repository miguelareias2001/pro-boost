"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CREDIT_PACKS,
  type PackId,
  formatPrice,
  VAT_STATUS_TEXT,
} from "@/lib/pricing";
import { LIVRO_RECLAMACOES, CONTACT } from "@/lib/legal-constants";

interface PreContractualInfoProps {
  packId: PackId;
}

export function PreContractualInfo({ packId }: PreContractualInfoProps) {
  const [isOpen, setIsOpen] = useState(false);

  const pack = CREDIT_PACKS[packId];
  const totalPrice = formatPrice(pack.price);

  const infoItems = [
    {
      label: "Service",
      value: "AI-powered resume evaluation and improved resume generation",
    },
    {
      label: "Total price",
      value: (
        <span>
          {totalPrice} ({pack.credits}{" "}
          {pack.credits === 1 ? "credit" : "credits"}).{" "}
          <span className="text-muted-foreground">{VAT_STATUS_TEXT}</span>
        </span>
      ),
    },
    {
      label: "Payment method",
      value: "Credit/debit card via Stripe",
    },
    {
      label: "Delivery",
      value: "Immediate digital delivery upon payment confirmation",
    },
    {
      label: "Right of withdrawal",
      value: (
        <Link
          href="/withdrawal"
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-800 underline underline-offset-2"
        >
          14-day right of withdrawal
        </Link>
      ),
      detail: "(waived for immediate digital delivery)",
    },
    {
      label: "Complaints",
      value: (
        <span>
          <a
            href={LIVRO_RECLAMACOES.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 underline underline-offset-2"
          >
            {LIVRO_RECLAMACOES.label}
          </a>{" "}
          &middot;{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-800 underline underline-offset-2"
          >
            {CONTACT.email}
          </a>
        </span>
      ),
    },
    {
      label: "Governing law",
      value:
        "Portuguese law applies. EU consumer protection rights are preserved.",
    },
    {
      label: "Contract language",
      value: "English",
    },
  ];

  return (
    <div className="rounded-xl border bg-card p-6">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between text-left"
        aria-expanded={isOpen}
      >
        <span className="text-sm font-semibold">
          Consumer Information (EU)
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && (
        <div className="mt-4 space-y-3">
          {infoItems.map((item) => (
            <div key={item.label} className="grid grid-cols-[120px_1fr] gap-2 text-sm">
              <span className="font-medium text-muted-foreground">
                {item.label}
              </span>
              <span>
                {item.value}
                {item.detail && (
                  <span className="text-muted-foreground">
                    {" "}
                    {item.detail}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

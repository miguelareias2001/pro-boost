"use client"

import { useState } from "react";
import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface TermsAcceptanceProps {
  onAcceptanceChange: (accepted: boolean) => void;
}

export function TermsAcceptance({ onAcceptanceChange }: TermsAcceptanceProps) {
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [withdrawalAccepted, setWithdrawalAccepted] = useState(false);

  const handleTermsChange = (checked: boolean) => {
    setTermsAccepted(checked);
    onAcceptanceChange(checked && withdrawalAccepted);
  };

  const handleWithdrawalChange = (checked: boolean) => {
    setWithdrawalAccepted(checked);
    onAcceptanceChange(termsAccepted && checked);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <Checkbox
          id="terms"
          checked={termsAccepted}
          onCheckedChange={(checked) =>
            handleTermsChange(checked === true)
          }
          className="mt-0.5"
        />
        <label
          htmlFor="terms"
          className="text-sm text-muted-foreground leading-snug cursor-pointer"
        >
          I have read and agree to the{" "}
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 underline underline-offset-2"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 underline underline-offset-2"
          >
            Privacy Policy
          </Link>
        </label>
      </div>

      <div className="flex items-start gap-3">
        <Checkbox
          id="withdrawal"
          checked={withdrawalAccepted}
          onCheckedChange={(checked) =>
            handleWithdrawalChange(checked === true)
          }
          className="mt-0.5"
        />
        <label
          htmlFor="withdrawal"
          className="text-sm text-muted-foreground leading-snug cursor-pointer"
        >
          I consent to immediate delivery of this digital service and
          acknowledge that I lose my 14-day right of withdrawal under EU law
          once delivery begins.
        </label>
      </div>
    </div>
  );
}

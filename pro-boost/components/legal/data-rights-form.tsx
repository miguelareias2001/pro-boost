"use client";

import { useState, useRef } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GDPR, type GdprRequestType } from "@/lib/legal-constants";

/** Map from short request type key to the corresponding GDPR.rights entry article number */
const REQUEST_TYPE_MAP: { value: GdprRequestType; article: string; label: string }[] = [
  { value: "access", article: "15", label: "Right of Access (Art. 15)" },
  { value: "rectification", article: "16", label: "Right to Rectification (Art. 16)" },
  { value: "erasure", article: "17", label: "Right to Erasure (Art. 17)" },
  { value: "restriction", article: "18", label: "Right to Restriction (Art. 18)" },
  { value: "portability", article: "20", label: "Right to Data Portability (Art. 20)" },
  { value: "objection", article: "21", label: "Right to Object (Art. 21)" },
  { value: "automated-decisions", article: "22", label: "Right Regarding Automated Decisions (Art. 22)" },
];

export function DataRightsForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState<GdprRequestType>("access");
  const [description, setDescription] = useState("");
  const honeypotRef = useRef<HTMLInputElement>(null);

  const selectedLabel = REQUEST_TYPE_MAP.find((r) => r.value === requestType)?.label ?? requestType;
  const subject = `GDPR Data Rights Request - ${selectedLabel}`;
  const body = [
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Request Type: ${selectedLabel}`,
    "",
    "Description of Request:",
    description,
  ].join("\n");

  const mailtoHref = `mailto:${GDPR.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const isFormValid =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    description.trim().length > 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Honeypot check — if filled, silently ignore (spam bot)
    if (honeypotRef.current?.value) return;
    if (!isFormValid) return;
    window.open(mailtoHref, "_blank");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Honeypot field — hidden from real users, visible to bots */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="data-rights-website">Website</label>
        <input
          ref={honeypotRef}
          id="data-rights-website"
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="data-rights-name">Full Name</Label>
        <Input
          id="data-rights-name"
          type="text"
          placeholder="Your full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="data-rights-email">Email Address</Label>
        <Input
          id="data-rights-email"
          type="email"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="data-rights-type">Request Type</Label>
        <Select
          value={requestType}
          onValueChange={(value) => setRequestType(value as GdprRequestType)}
        >
          <SelectTrigger id="data-rights-type">
            <SelectValue placeholder="Select a right" />
          </SelectTrigger>
          <SelectContent>
            {REQUEST_TYPE_MAP.map((right) => (
              <SelectItem key={right.value} value={right.value}>
                {right.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="data-rights-description">
          Description of Request
        </Label>
        <Textarea
          id="data-rights-description"
          placeholder="Describe your request in detail..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          rows={4}
        />
      </div>

      <Button type="submit" disabled={!isFormValid} className="w-full">
        <Mail className="h-4 w-4" />
        Open Email Client
      </Button>

      <p className="text-xs text-muted-foreground text-center">
        This will open your default email client with a pre-filled message to{" "}
        <span className="font-medium">{GDPR.contactEmail}</span>.
      </p>
    </form>
  );
}

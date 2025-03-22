
import React from 'react';
import { X, Plus } from 'lucide-react';

// Form label component
export const FormLabel = ({ htmlFor, children }: { htmlFor: string, children: React.ReactNode }) => (
  <label htmlFor={htmlFor} className="form-label">
    {children}
  </label>
);

// Text input component
export const TextInput = ({
  id,
  placeholder,
  value,
  onChange,
  required = false,
  disabled = false,
  type = "text",
  className = "",
}: {
  id: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  disabled?: boolean;
  type?: "text" | "email" | "tel" | "password";
  className?: string;
}) => (
  <input
    id={id}
    name={id}
    type={type}
    placeholder={placeholder}
    value={value}
    onChange={onChange}
    required={required}
    disabled={disabled}
    className={`form-input ${className}`}
  />
);

// Textarea component
export const TextArea = ({
  id,
  placeholder,
  value,
  onChange,
  required = false,
  rows = 3,
  className = "",
}: {
  id: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  required?: boolean;
  rows?: number;
  className?: string;
}) => (
  <textarea
    id={id}
    name={id}
    placeholder={placeholder}
    value={value}
    onChange={onChange}
    required={required}
    rows={rows}
    className={`form-input resize-none ${className}`}
  />
);

// Select component
export const SelectInput = ({
  id,
  options,
  value,
  onChange,
  required = false,
  className = "",
}: {
  id: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  required?: boolean;
  className?: string;
}) => (
  <select
    id={id}
    name={id}
    value={value}
    onChange={onChange}
    required={required}
    className={`form-input ${className}`}
  >
    {options.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ))}
  </select>
);

// Form group component
export const FormGroup = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div className={`form-group ${className}`}>
    {children}
  </div>
);

// Removable field group for dynamic fields
export const RemovableFieldGroup = ({
  children,
  onRemove,
  showRemove = true,
  className = "",
}: {
  children: React.ReactNode;
  onRemove: () => void;
  showRemove?: boolean;
  className?: string;
}) => (
  <div className={`relative p-4 bg-secondary/50 rounded-md mb-4 ${className}`}>
    {showRemove && (
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-2 right-2 p-1 text-muted-foreground hover:text-destructive transition-colors"
        aria-label="Remove item"
      >
        <X size={16} />
      </button>
    )}
    {children}
  </div>
);

// Add button for adding dynamic fields
export const AddButton = ({
  onClick,
  disabled = false,
  children,
  id,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  id: string;
}) => (
  <button
    id={id}
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center text-sm text-primary hover:text-primary/80 disabled:text-muted-foreground disabled:cursor-not-allowed transition-colors"
  >
    <Plus size={16} className="mr-1" />
    {children}
  </button>
);

// Form action buttons
export const FormActions = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div className={`flex gap-3 mt-6 ${className}`}>
    {children}
  </div>
);

// Primary button
export const PrimaryButton = ({
  children,
  type = "button",
  onClick,
  disabled = false,
  id,
  className = "",
}: {
  children: React.ReactNode;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
  disabled?: boolean;
  id: string;
  className?: string;
}) => (
  <button
    id={id}
    type={type}
    onClick={onClick}
    disabled={disabled}
    className={`btn-primary ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
  >
    {children}
  </button>
);

// Secondary button
export const SecondaryButton = ({
  children,
  type = "button",
  onClick,
  disabled = false,
  id,
  className = "",
}: {
  children: React.ReactNode;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
  disabled?: boolean;
  id: string;
  className?: string;
}) => (
  <button
    id={id}
    type={type}
    onClick={onClick}
    disabled={disabled}
    className={`btn-secondary ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
  >
    {children}
  </button>
);

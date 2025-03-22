
import React, { useState, useRef } from 'react';
import { toast } from 'sonner';
import { PageContainer } from '../components/layout/PageContainer';
import {
  FormGroup,
  FormLabel,
  TextInput,
  SelectInput,
  FormActions,
  PrimaryButton,
  SecondaryButton
} from '../components/ui-elements/FormFields';
import { Copy, Check } from 'lucide-react';

interface SignatureData {
  name: string;
  title: string;
  company: string;
  phone: string;
  email: string;
  links: string;
  style: string;
}

const SignatureGenerator = () => {
  const [signatureData, setSignatureData] = useState<SignatureData>({
    name: '',
    title: '',
    company: '',
    phone: '',
    email: '',
    links: '',
    style: 'simple',
  });

  const [previewed, setPreviewed] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [signatureHtml, setSignatureHtml] = useState('');
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Handle change for all fields
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    setSignatureData({
      ...signatureData,
      [id.replace('sig-', '')]: value,
    });
  };

  // Preview signature
  const previewSignature = () => {
    // Simple validation
    if (!signatureData.name || !signatureData.title || !signatureData.company || !signatureData.phone || !signatureData.email) {
      toast.error('Please fill in all required fields');
      return;
    }

    setPreviewed(true);
  };

  // Generate signature
  const generateSignature = async () => {
    if (!previewed) {
      toast.error('Please preview your signature first');
      return;
    }

    setGenerating(true);

    try {
      // In a real app, this would be an actual API call
      // const response = await fetch('/api/signature', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({
      //     ...signatureData,
      //     links: signatureData.links.split(',').map(link => link.trim()),
      //   }),
      // });
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Generate HTML signature (in a real app, this would come from the API)
      let htmlSignature = '';
      
      if (signatureData.style === 'simple') {
        htmlSignature = `
<div style="font-family: Arial, sans-serif; color: #333; line-height: 1.5;">
  <div><strong>${signatureData.name}</strong></div>
  <div>${signatureData.title} at ${signatureData.company}</div>
  <div style="margin-top: 8px;">
    <span>Phone: ${signatureData.phone}</span> | <span>Email: ${signatureData.email}</span>
  </div>
  ${signatureData.links ? `
  <div style="margin-top: 8px;">
    ${signatureData.links.split(',').map(link => `<a href="#" style="color: #3b82f6; text-decoration: none; margin-right: 10px;">${link.trim()}</a>`).join('')}
  </div>
  ` : ''}
</div>`;
      } else {
        // Highlight style
        htmlSignature = `
<div style="font-family: Arial, sans-serif; max-width: 400px; border-left: 3px solid #3b82f6; padding-left: 15px; color: #333;">
  <div style="font-size: 16px; font-weight: bold; color: #3b82f6;">${signatureData.name}</div>
  <div style="font-size: 14px;">${signatureData.title} | ${signatureData.company}</div>
  <div style="margin-top: 8px; font-size: 13px;">
    <div>Phone: ${signatureData.phone}</div>
    <div>Email: <a href="mailto:${signatureData.email}" style="color: #3b82f6; text-decoration: none;">${signatureData.email}</a></div>
  </div>
  ${signatureData.links ? `
  <div style="margin-top: 8px; font-size: 13px;">
    ${signatureData.links.split(',').map(link => `<a href="#" style="color: #3b82f6; text-decoration: none; margin-right: 10px;">${link.trim()}</a>`).join('')}
  </div>
  ` : ''}
</div>`;
      }
      
      setSignatureHtml(htmlSignature);
      toast.success('Signature generated successfully!');
    } catch (error) {
      toast.error('Failed to generate signature', {
        description: 'Please try again later.',
      });
    } finally {
      setGenerating(false);
    }
  };

  // Copy signature to clipboard
  const copySignature = () => {
    if (textareaRef.current) {
      textareaRef.current.select();
      document.execCommand('copy');
      setCopied(true);
      
      toast.success('Signature copied to clipboard!');
      
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  };

  // Style options
  const styleOptions = [
    { value: 'simple', label: 'Simple' },
    { value: 'highlight', label: 'Highlight' },
  ];

  return (
    <PageContainer className="bg-gradient-to-br from-blue-50 to-cyan-50">
      <div className="page-transition py-12 px-4 sm:px-6 lg:py-16 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold mb-2">Email Signature Generator</h1>
            <p className="text-foreground/70 max-w-2xl mx-auto">
              Create a professional email signature to enhance your communications
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Form Column */}
            <div className="glass-card p-6 rounded-xl">
              <form id="signature-form" className="space-y-4">
                <h2 className="text-xl font-semibold mb-4">Signature Information</h2>
                
                <FormGroup>
                  <FormLabel htmlFor="sig-name">Name</FormLabel>
                  <TextInput
                    id="sig-name"
                    value={signatureData.name}
                    onChange={handleChange}
                    placeholder="John Doe"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="sig-title">Job Title</FormLabel>
                  <TextInput
                    id="sig-title"
                    value={signatureData.title}
                    onChange={handleChange}
                    placeholder="Software Engineer"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="sig-company">Company</FormLabel>
                  <TextInput
                    id="sig-company"
                    value={signatureData.company}
                    onChange={handleChange}
                    placeholder="Acme Inc."
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="sig-phone">Phone</FormLabel>
                  <TextInput
                    id="sig-phone"
                    value={signatureData.phone}
                    onChange={handleChange}
                    placeholder="(123) 456-7890"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="sig-email">Email</FormLabel>
                  <TextInput
                    id="sig-email"
                    type="email"
                    value={signatureData.email}
                    onChange={handleChange}
                    placeholder="john@example.com"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="sig-links">Social Links</FormLabel>
                  <TextInput
                    id="sig-links"
                    value={signatureData.links}
                    onChange={handleChange}
                    placeholder="LinkedIn, Website"
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="sig-style">Style</FormLabel>
                  <SelectInput
                    id="sig-style"
                    options={styleOptions}
                    value={signatureData.style}
                    onChange={handleChange}
                    required
                  />
                </FormGroup>
                
                <FormActions>
                  <SecondaryButton
                    id="preview-sig-btn"
                    type="button"
                    onClick={previewSignature}
                  >
                    Preview
                  </SecondaryButton>
                  
                  <PrimaryButton
                    id="generate-sig-btn"
                    type="button"
                    onClick={generateSignature}
                    disabled={!previewed || generating}
                  >
                    {generating ? 'Generating...' : 'Generate Signature'}
                  </PrimaryButton>
                </FormActions>
              </form>
            </div>

            {/* Preview Column */}
            <div className="preview-container">
              <h2 className="text-xl font-semibold mb-6">Preview</h2>
              
              <div id="sig-preview" className={`p-6 border rounded-md min-h-[200px] bg-white transition-opacity duration-300 ${previewed ? 'opacity-100' : 'opacity-50'}`}>
                {previewed ? (
                  <div>
                    {/* Simple style */}
                    {signatureData.style === 'simple' && (
                      <div className="font-sans">
                        <div className="font-semibold text-lg">{signatureData.name}</div>
                        <div className="text-muted-foreground">
                          {signatureData.title} at {signatureData.company}
                        </div>
                        <div className="mt-2">
                          <span>Phone: {signatureData.phone}</span> | <span>Email: {signatureData.email}</span>
                        </div>
                        {signatureData.links && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {signatureData.links.split(',').map((link, index) => (
                              <a key={index} href="#" className="text-primary hover:underline">
                                {link.trim()}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Highlight style */}
                    {signatureData.style === 'highlight' && (
                      <div className="font-sans border-l-4 border-primary pl-4">
                        <div className="font-semibold text-lg text-primary">{signatureData.name}</div>
                        <div className="text-foreground">
                          {signatureData.title} | {signatureData.company}
                        </div>
                        <div className="mt-2 text-sm">
                          <div>Phone: {signatureData.phone}</div>
                          <div>Email: <a href={`mailto:${signatureData.email}`} className="text-primary hover:underline">{signatureData.email}</a></div>
                        </div>
                        {signatureData.links && (
                          <div className="mt-2 flex flex-wrap gap-3 text-sm">
                            {signatureData.links.split(',').map((link, index) => (
                              <a key={index} href="#" className="text-primary hover:underline">
                                {link.trim()}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-muted-foreground">Click "Preview" to see your signature</p>
                  </div>
                )}
              </div>
              
              {signatureHtml && (
                <div className="mt-6 animate-fade-in">
                  <h3 className="font-medium mb-2">Generated HTML</h3>
                  <div className="relative">
                    <textarea
                      id="sig-output"
                      ref={textareaRef}
                      className="w-full h-32 p-3 text-xs font-mono bg-secondary/50 border rounded-md"
                      value={signatureHtml}
                      readOnly
                    />
                    <button
                      type="button"
                      className="absolute top-2 right-2 p-2 bg-white/80 text-primary hover:bg-white rounded-md transition-colors"
                      onClick={copySignature}
                      aria-label="Copy to clipboard"
                    >
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Copy this HTML and paste it into your email client's signature settings.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export default SignatureGenerator;

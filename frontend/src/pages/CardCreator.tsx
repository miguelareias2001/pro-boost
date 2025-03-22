
import React, { useState } from 'react';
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
import { Phone, Mail, Link as LinkIcon } from 'lucide-react';

interface CardData {
  name: string;
  title: string;
  company: string;
  phone: string;
  email: string;
  links: string;
  design: string;
}

const CardCreator = () => {
  const [cardData, setCardData] = useState<CardData>({
    name: '',
    title: '',
    company: '',
    phone: '',
    email: '',
    links: '',
    design: 'elegant',
  });

  const [previewed, setPreviewed] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Handle change for all fields
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    setCardData({
      ...cardData,
      [id.replace('card-', '')]: value,
    });
  };

  // Preview business card
  const previewCard = () => {
    // Simple validation
    if (!cardData.name || !cardData.title || !cardData.company || !cardData.phone || !cardData.email) {
      toast.error('Please fill in all required fields');
      return;
    }

    setPreviewed(true);
  };

  // Generate business card
  const generateCard = async () => {
    if (!previewed) {
      toast.error('Please preview your card first');
      return;
    }

    setGenerating(true);

    try {
      // In a real app, this would be an actual API call
      // const response = await fetch('/api/card', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({
      //     ...cardData,
      //     links: cardData.links.split(',').map(link => link.trim()),
      //   }),
      // });
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      toast.success('Business card generated successfully!', {
        description: 'In a real app, this would download an image.',
      });
    } catch (error) {
      toast.error('Failed to generate business card', {
        description: 'Please try again later.',
      });
    } finally {
      setGenerating(false);
    }
  };

  // Design options
  const designOptions = [
    { value: 'elegant', label: 'Elegant' },
    { value: 'colorful', label: 'Colorful' },
  ];

  return (
    <PageContainer className="bg-gradient-to-br from-indigo-50 to-rose-50">
      <div className="page-transition py-12 px-4 sm:px-6 lg:py-16 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold mb-2">Digital Business Card Creator</h1>
            <p className="text-foreground/70 max-w-2xl mx-auto">
              Create a modern digital business card that you can share instantly
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Form Column */}
            <div className="glass-card p-6 rounded-xl">
              <form id="card-form" className="space-y-4">
                <h2 className="text-xl font-semibold mb-4">Card Information</h2>
                
                <FormGroup>
                  <FormLabel htmlFor="card-name">Name</FormLabel>
                  <TextInput
                    id="card-name"
                    value={cardData.name}
                    onChange={handleChange}
                    placeholder="John Doe"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="card-title">Job Title</FormLabel>
                  <TextInput
                    id="card-title"
                    value={cardData.title}
                    onChange={handleChange}
                    placeholder="Software Engineer"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="card-company">Company</FormLabel>
                  <TextInput
                    id="card-company"
                    value={cardData.company}
                    onChange={handleChange}
                    placeholder="Acme Inc."
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="card-phone">Phone</FormLabel>
                  <TextInput
                    id="card-phone"
                    value={cardData.phone}
                    onChange={handleChange}
                    placeholder="(123) 456-7890"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="card-email">Email</FormLabel>
                  <TextInput
                    id="card-email"
                    type="email"
                    value={cardData.email}
                    onChange={handleChange}
                    placeholder="john@example.com"
                    required
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="card-links">Social Links</FormLabel>
                  <TextInput
                    id="card-links"
                    value={cardData.links}
                    onChange={handleChange}
                    placeholder="LinkedIn, Twitter, Website"
                  />
                </FormGroup>
                
                <FormGroup>
                  <FormLabel htmlFor="card-design">Design</FormLabel>
                  <SelectInput
                    id="card-design"
                    options={designOptions}
                    value={cardData.design}
                    onChange={handleChange}
                    required
                  />
                </FormGroup>
                
                <FormActions>
                  <SecondaryButton
                    id="preview-card-btn"
                    type="button"
                    onClick={previewCard}
                  >
                    Preview
                  </SecondaryButton>
                  
                  <PrimaryButton
                    id="generate-card-btn"
                    type="button"
                    onClick={generateCard}
                    disabled={!previewed || generating}
                  >
                    {generating ? 'Generating...' : 'Generate Card'}
                  </PrimaryButton>
                </FormActions>
              </form>
            </div>

            {/* Preview Column */}
            <div className="preview-container">
              <h2 className="text-xl font-semibold mb-6">Preview</h2>
              
              <div className="flex items-center justify-center p-4">
                <div 
                  id="card-preview" 
                  className={`w-full max-w-md aspect-[3.5/2] rounded-xl overflow-hidden transition-all duration-300 shadow-lg ${previewed ? 'scale-100 opacity-100' : 'scale-95 opacity-50'}`}
                >
                  {cardData.design === 'elegant' ? (
                    // Elegant design
                    <div className="w-full h-full bg-gradient-to-br from-gray-100 to-gray-200 flex flex-col p-6 relative">
                      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiMzODhiZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djZoNnYtNmgtNnptNiAwaDZ2LTZoLTZ2NnptLTE4IDZoNnYtNmgtNnY2em02LTZoNnYtNmgtNnY2em0tNi0xOHY2aDZ2LTZoLTZ6bTYgMGg2di02aC02djZ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-10" />
                      <div className="flex-grow flex flex-col justify-center items-center text-center z-10">
                        <h3 className="text-2xl font-bold tracking-tight">{cardData.name || 'Your Name'}</h3>
                        <p className="text-muted-foreground">{cardData.title || 'Job Title'} {cardData.company ? `at ${cardData.company}` : 'at Company'}</p>
                        
                        <div className="mt-4 flex flex-col space-y-1">
                          {cardData.phone && (
                            <div className="flex items-center justify-center">
                              <Phone size={14} className="mr-2 text-primary" />
                              <span className="text-sm">{cardData.phone}</span>
                            </div>
                          )}
                          
                          {cardData.email && (
                            <div className="flex items-center justify-center">
                              <Mail size={14} className="mr-2 text-primary" />
                              <span className="text-sm">{cardData.email}</span>
                            </div>
                          )}
                        </div>
                        
                        {cardData.links && (
                          <div className="mt-3 flex flex-wrap justify-center gap-2">
                            {cardData.links.split(',').map((link, index) => (
                              <div key={index} className="flex items-center px-2 py-1 bg-white/70 rounded-md">
                                <LinkIcon size={12} className="mr-1 text-primary" />
                                <span className="text-xs">{link.trim()}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      <div className="absolute bottom-3 right-3">
                        <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                          <span className="text-xs font-medium text-primary">CARD</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Colorful design
                    <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex flex-col p-6 relative text-white">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mt-10 -mr-10" />
                      <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -mb-8 -ml-8" />
                      
                      <div className="flex-grow flex flex-col justify-center z-10">
                        <h3 className="text-2xl font-bold tracking-tight">{cardData.name || 'Your Name'}</h3>
                        <p className="text-white/80 font-medium">{cardData.title || 'Job Title'}</p>
                        <p className="text-white/70 text-sm">{cardData.company || 'Company'}</p>
                        
                        <div className="mt-4 flex flex-col space-y-2">
                          {cardData.phone && (
                            <div className="flex items-center">
                              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center mr-2">
                                <Phone size={14} className="text-white" />
                              </div>
                              <span className="text-sm">{cardData.phone}</span>
                            </div>
                          )}
                          
                          {cardData.email && (
                            <div className="flex items-center">
                              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center mr-2">
                                <Mail size={14} className="text-white" />
                              </div>
                              <span className="text-sm">{cardData.email}</span>
                            </div>
                          )}
                        </div>
                        
                        {cardData.links && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {cardData.links.split(',').map((link, index) => (
                              <div key={index} className="flex items-center px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full">
                                <LinkIcon size={12} className="mr-1" />
                                <span className="text-xs">{link.trim()}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              {!previewed && (
                <div className="text-center mt-8 text-muted-foreground">
                  <p>Click "Preview" to see your digital business card</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export default CardCreator;


import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PageContainer } from '../components/layout/PageContainer';
import { ChevronRight, Mail, Check, Star, Package } from 'lucide-react';

const Index = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    
    // Simulate API call
    try {
      // This would be a real API call in a production environment
      // await fetch('/api/signup', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ email }),
      // });
      
      // For demo, we'll just simulate a successful call
      await new Promise(resolve => setTimeout(resolve, 800));
      
      toast.success('Thanks for signing up!', {
        description: 'We\'ll notify you when we launch.',
      });
      
      setEmail('');
    } catch (error) {
      toast.error('Something went wrong', {
        description: 'Please try again later.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuyPackage = () => {
    // This would redirect to payment in a real application
    // For now, let's navigate to the resume builder
    navigate('/resume-builder');
  };

  const features = [
    {
      title: 'Professional Resume',
      description: 'Create a stunning resume that stands out with our modern templates',
      icon: Star,
      price: '$5',
    },
    {
      title: 'Digital Business Card',
      description: 'Share your contact information instantly with a sleek digital card',
      icon: Mail,
      price: '$4',
    },
    {
      title: 'Email Signature',
      description: 'Leave a lasting impression with a custom email signature',
      icon: Check,
      price: '$3',
    },
  ];

  return (
    <PageContainer>
      <div className="page-transition">
        {/* Hero Section */}
        <section className="relative min-h-[90vh] flex items-center px-6 md:px-8">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-indigo-50 z-[-1]" />
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiMzODhiZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djZoNnYtNmgtNnptNiAwaDZ2LTZoLTZ2NnptLTE4IDZoNnYtNmgtNnY2em02LTZoNnYtNmgtNnY2em0tNi0xOHY2aDZ2LTZoLTZ6bTYgMGg2di02aC02djZ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-50 z-[-1]" />
          
          <div className="max-w-4xl mx-auto text-center">
            <span className="inline-block animate-fade-up px-3 py-1 mb-6 text-sm bg-primary/10 text-primary rounded-full font-medium">
              Complete Personal Branding Package
            </span>
            
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-4 animate-fade-up" style={{ animationDelay: '100ms' }}>
              Elevate Your Personal Brand in Minutes
            </h1>
            
            <p className="text-xl lg:text-2xl text-foreground/70 mb-8 max-w-3xl mx-auto animate-fade-up" style={{ animationDelay: '200ms' }}>
              Create a resume, digital business card, and email signature for just $10
            </p>
            
            <div className="animate-fade-up" style={{ animationDelay: '300ms' }}>
              <button 
                id="buy-package-btn"
                onClick={handleBuyPackage}
                className="btn-primary text-base"
              >
                Buy Package Now
                <ChevronRight size={18} className="ml-1" />
              </button>
            </div>
            
            <p className="mt-6 text-foreground/60 text-sm animate-fade-up" style={{ animationDelay: '400ms' }}>
              Perfect for professionals, freelancers, and small businesses.
            </p>
          </div>
        </section>
        
        {/* Features Section */}
        <section className="page-section bg-white">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold mb-4">Everything You Need For Your Personal Brand</h2>
              <p className="text-foreground/70 max-w-2xl mx-auto">
                Our complete branding package includes all the tools you need to showcase your professional identity.
              </p>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
              {features.map((feature, index) => (
                <div 
                  key={feature.title}
                  className="glass-card p-6 rounded-xl group hover:shadow-xl transition-all duration-300"
                  style={{ animationDelay: `${index * 100 + 500}ms` }}
                >
                  <div className="bg-primary/10 p-3 rounded-lg w-12 h-12 flex items-center justify-center mb-4 text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-300">
                    <feature.icon size={24} />
                  </div>
                  
                  <h3 className="text-xl font-semibold mb-2 flex items-center">
                    {feature.title}
                    <span className="ml-2 text-sm bg-accent/10 text-accent px-2 py-0.5 rounded-full">
                      {feature.price}
                    </span>
                  </h3>
                  
                  <p className="text-foreground/70">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
            
            <div className="mt-12 text-center">
              <div className="glass-card inline-block p-6 rounded-xl border-2 border-primary/20">
                <div className="flex items-center mb-4">
                  <Package size={24} className="text-primary mr-2" />
                  <h3 className="text-xl font-semibold">Complete Package</h3>
                </div>
                <p className="text-foreground/70 mb-4">Get all three tools at a discounted price</p>
                <div className="flex justify-center items-center">
                  <span className="text-3xl font-bold text-primary">$10</span>
                  <span className="text-foreground/50 ml-2 line-through">$12</span>
                </div>
              </div>
            </div>
          </div>
        </section>
        
        {/* Email Signup Section */}
        <section className="page-section bg-gradient-to-br from-primary/5 to-accent/5">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-4">Stay Updated</h2>
            <p className="text-foreground/70 mb-8 max-w-2xl mx-auto">
              Sign up for our newsletter to receive updates and special offers on our personal branding tools.
            </p>
            
            <form onSubmit={handleSignup} className="max-w-md mx-auto">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email for a launch discount"
                  required
                  className="form-input flex-grow"
                />
                <button
                  id="signup-btn"
                  type="submit"
                  disabled={submitting}
                  className="btn-primary whitespace-nowrap"
                >
                  {submitting ? 'Signing Up...' : 'Sign Up'}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </PageContainer>
  );
};

export default Index;

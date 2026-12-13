import React, { useEffect } from 'react';
import MainLayout from '@/components/layout/MainLayout';
import PostingRulesContent from '@/components/PostingRulesContent';


const PostingRules: React.FC = () => {
  // Basic SEO
  useEffect(() => {
    const title = 'Posting Rules and Guidelines';
    document.title = title;

    const desc = 'Posting rules for SwapsCircle: what you can list, what’s prohibited, and how to create high‑quality listings.';
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', desc);

    // Canonical
    let link: HTMLLinkElement | null = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', `${window.location.origin}/posting-rules`);

    // Structured data (FAQ)
    const faqLd = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What items are prohibited?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Illegal items, weapons, adult content, counterfeit goods, recalled items, endangered species, and anything that promotes harm are not allowed.'
          }
        },
        {
          '@type': 'Question',
          name: 'How should I price my item?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Use a fair, realistic value. Include a price range if you are open to offers or trades. Misleading pricing or hidden conditions is not permitted.'
          }
        },
        {
          '@type': 'Question',
          name: 'What photo standards apply?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Upload clear, unedited photos of the actual item you own. No stock photos, watermarks, or images with personal information. At least one main photo is required.'
          }
        },
        {
          '@type': 'Question',
          name: 'Can I post the same item multiple times?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Duplicate or spam listings are not allowed. Update your existing post instead of creating duplicates.'
          }
        }
      ]
    };

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify(faqLd);
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  return (
    <MainLayout>
      <header className="mb-6">
        <h1 className="text-3xl font-bold">Posting Rules and Guidelines</h1>
        <p className="text-muted-foreground mt-1 text-sm">Keep SwapsCircle safe and fair. Review these rules before posting.</p>
      </header>

      <PostingRulesContent />
    </MainLayout>
  );
};

export default PostingRules;

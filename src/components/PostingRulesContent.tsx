import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ShieldAlert, Image as ImageIcon, Tag, HandCoins, Info } from "lucide-react";

const PostingRulesContent = () => (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              <h2 className="text-xl font-semibold">Prohibited items</h2>
            </div>
            <Separator />
            <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
              <li>Illegal items, weapons, explosives, or hazardous materials.</li>
              <li>Drugs, alcohol, tobacco, or related paraphernalia.</li>
              <li>Adult content or services; explicit or suggestive material.</li>
              <li>Counterfeit, stolen, recalled, or otherwise infringing goods.</li>
              <li>Animals (live) and products from endangered species.</li>
              <li>Personal data, financial instruments, or government documents.</li>
              <li>Anything promoting hate, self-harm, or violence.</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              <h2 className="text-xl font-semibold">Listing quality standards</h2>
            </div>
            <Separator />
            <div className="grid md:grid-cols-2 gap-4 text-sm text-muted-foreground">
              <div>
                <h3 className="font-medium text-foreground mb-2">Photos</h3>
                <ul className="list-disc pl-5 space-y-2">
                  <li>Use clear photos of the actual item you own (no stock photos).</li>
                  <li>Avoid watermarks, logos, or personal info in images.</li>
                  <li>Show any flaws or wear honestly.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-medium text-foreground mb-2">Title & description</h3>
                <ul className="list-disc pl-5 space-y-2">
                  <li>Write accurate, concise titles; no emojis or ALL CAPS spam.</li>
                  <li>Describe condition, brand, model, and included accessories.</li>
                  <li>No external links, phone numbers, or solicitation.</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              <h2 className="text-xl font-semibold">Pricing and availability</h2>
            </div>
            <Separator />
            <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
              
              <li>Don’t misrepresent retail value or condition.</li>
              <li>Post only items you currently own and can trade.</li>
              <li>No bait listings or placeholders intended to redirect users.</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <HandCoins className="h-5 w-5" />
              <h2 className="text-xl font-semibold">Duplicate and spam policy</h2>
            </div>
            <Separator />
            <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
              <li>No duplicate listings for the same item. Update your post instead.</li>
              <li>Don’t flood categories with low-quality or repetitive posts.</li>
              <li>Excessive off-platform promotion or solicitation is not allowed.</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Info className="h-5 w-5" />
              <h2 className="text-xl font-semibold">Enforcement and appeals</h2>
            </div>
            <Separator />
            <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
              <li>Listings may be removed for rule violations without prior notice.</li>
              <li>Repeat violations can limit posting, messaging, or account access.</li>
              <li>If you believe a removal was in error, reply to the notice or contact support from your notifications.</li>
            </ul>
          </CardContent>
        </Card>
      </div>
);

export default PostingRulesContent;

import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/states";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <EmptyState
        icon={Compass}
        title="This path doesn't lead anywhere"
        description="The page you're looking for doesn't exist. Let's get you back on the trail."
        action={
          <Button asChild className="rounded-full">
            <Link href="/">
              <Home data-icon="inline-start" /> Go home
            </Link>
          </Button>
        }
      />
    </div>
  );
}

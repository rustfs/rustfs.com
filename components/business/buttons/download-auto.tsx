'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ChevronDownIcon, DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";

type DownloadOptionKey = "windows" | "macos" | "linux" | "docker" | "fallback";

interface DownloadOption {
  key: DownloadOptionKey;
  label: string;
  description: string;
}

const DOWNLOAD_URLS: Record<DownloadOptionKey, string> = {
  windows: "/download/windows",
  macos: "/download/macos",
  linux: "/download/linux",
  docker: "/download/docker",
  fallback: "/download",
};

const DOWNLOAD_OPTIONS: DownloadOption[] = [
  { key: "windows", label: "Windows", description: "For Windows 10/11" },
  { key: "macos", label: "macOS", description: "For macOS 10.15+" },
  { key: "linux", label: "Linux", description: "For Ubuntu 18.04+ / CentOS 7+" },
  { key: "docker", label: "Docker", description: "For Docker 20.10+" },
  { key: "fallback", label: "Other platforms", description: "View all releases" },
];

export default function DownloadAuto({ className }: { className?: string }) {
  const [selectedOption, setSelectedOption] = useState<DownloadOptionKey>("fallback");
  const [autoDetectedSystem, setAutoDetectedSystem] = useState<DownloadOptionKey>("fallback");

  useEffect(() => {
    const detectSystem = () => {
      const userAgent = navigator.userAgent.toLowerCase();
      let detectedSystem: DownloadOptionKey = 'fallback';

      if (userAgent.includes('mac')) {
        detectedSystem = "macos";
      } else if (userAgent.includes('win')) {
        detectedSystem = "windows";
      } else if (userAgent.includes('linux')) {
        detectedSystem = "linux";
      }

      setAutoDetectedSystem(detectedSystem);
      setSelectedOption(detectedSystem);
    };

    detectSystem();
  }, []);

  const handleDownload = () => {
    const downloadUrl = DOWNLOAD_URLS[selectedOption];
    if (downloadUrl) {
      window.open(downloadUrl, '_blank');
    }
  };

  const handleOptionSelect = (optionKey: DownloadOptionKey) => {
    setSelectedOption(optionKey);
  };

  const buttonText =
    selectedOption === autoDetectedSystem
      ? "Download recommended"
      : selectedOption === "fallback"
        ? "Download now"
        : "Download selected";

  return (
    <div className={cn("relative inline-flex", className)}>
      {/* Primary download button */}
      <button
        className="motion-button group inline-flex h-12 items-center justify-center bg-[#0062FF] pl-6 pr-4 text-sm font-semibold text-white transition-colors hover:bg-[#014FDD] hover:text-white active:bg-[#014FDD] active:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0062FF]"
        onClick={handleDownload}
      >
        <span className="mr-2">{buttonText}</span>
        <DownloadIcon className="motion-arrow size-4 flex-none" />
      </button>

      {/* Platform selector dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="motion-button inline-flex size-12 items-center justify-center border-l border-white/20 bg-[#0062FF] text-sm font-semibold text-white transition-colors hover:bg-[#014FDD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0062FF]"
            aria-label={"Select platform"}
          >
            <ChevronDownIcon className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {DOWNLOAD_OPTIONS.map((option) => (
            <DropdownMenuItem
              key={option.key}
              onClick={() => handleOptionSelect(option.key)}
              className={cn(
                "flex items-center gap-3 cursor-pointer",
                selectedOption === option.key && "bg-accent"
              )}
            >
              <div className="flex-1">
                <div className="font-medium">
                  {option.label}
                </div>
                <div className="text-xs text-muted-foreground">
                  {option.description}
                  {option.key === autoDetectedSystem && " (Recommended)"}
                </div>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

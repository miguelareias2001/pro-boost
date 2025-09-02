"use client"

import { CheckCircle } from "lucide-react"
import { usePathname } from "next/navigation"

interface WorkflowStep {
  id: string
  title: string
  path: string
}

const workflowSteps: WorkflowStep[] = [
  { id: "select", title: "Select Documents", path: "/" },
  { id: "form", title: "Fill Information", path: "/form" },
  { id: "styles", title: "Choose Styles", path: "/styles" },
  { id: "checkout", title: "Payment", path: "/checkout" },
  { id: "generate", title: "Generate & Download", path: "/generate" },
]

export default function WorkflowProgress() {
  const pathname = usePathname()
  
  const currentStepIndex = workflowSteps.findIndex(step => 
    pathname === step.path || pathname.startsWith(step.path + "?")
  )

  if (currentStepIndex === -1) return null

  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 py-4">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="flex items-center justify-between">
          {workflowSteps.map((step, index) => {
            const isActive = index === currentStepIndex
            const isCompleted = index < currentStepIndex

            return (
              <div key={step.id} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div 
                    className={`
                      flex items-center justify-center w-8 h-8 rounded-full border-2 transition-colors
                      ${isActive 
                        ? "border-blue-600 bg-blue-600 text-white" 
                        : isCompleted 
                          ? "border-green-600 bg-green-600 text-white" 
                          : "border-gray-300 dark:border-gray-600 text-gray-400 dark:text-gray-500"
                      }
                    `}
                  >
                    {isCompleted ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <span className="text-sm font-medium">
                        {index + 1}
                      </span>
                    )}
                  </div>
                  <div 
                    className={`
                      mt-2 text-sm font-medium transition-colors
                      ${isActive 
                        ? "text-blue-600" 
                        : isCompleted 
                          ? "text-green-600" 
                          : "text-gray-500 dark:text-gray-400"
                      }
                    `}
                  >
                    {step.title}
                  </div>
                </div>
                
                {index < workflowSteps.length - 1 && (
                  <div 
                    className={`
                      flex-1 h-0.5 mx-4 transition-colors
                      ${index < currentStepIndex 
                        ? "bg-green-600" 
                        : "bg-gray-200 dark:bg-gray-700"
                      }
                    `}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
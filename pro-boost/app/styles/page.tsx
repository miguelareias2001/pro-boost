"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, ArrowRight, Check, Palette, FileText, CreditCard, Mail, Eye } from "lucide-react"
import type { DocumentType, StyleType } from "@/lib/types"

const styles = [
  {
    id: "modern",
    name: "Modern",
    description: "Clean and contemporary design",
    colors: ["#3B82F6", "#1E40AF", "#F3F4F6"],
    features: ["Minimalist layout", "Sans-serif fonts", "Blue accent colors"],
    previews: {
      resume: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px; background: white; color: #1f2937;">
          <div style="border-left: 4px solid #3B82F6; padding-left: 20px; margin-bottom: 30px;">
            <h1 style="font-size: 32px; font-weight: 700; color: #1f2937; margin: 0;">John Doe</h1>
            <p style="font-size: 18px; color: #3B82F6; margin: 5px 0;">Senior Software Engineer</p>
            <p style="color: #6b7280; margin: 5px 0;">john@example.com • +1 (555) 123-4567 • New York, NY</p>
          </div>
          <div style="margin-bottom: 25px;">
            <h2 style="font-size: 20px; color: #1f2937; border-bottom: 2px solid #3B82F6; padding-bottom: 5px; margin-bottom: 15px;">Professional Summary</h2>
            <p style="color: #4b5563; line-height: 1.6;">Experienced software engineer with 5+ years developing scalable web applications...</p>
          </div>
          <div style="margin-bottom: 25px;">
            <h2 style="font-size: 20px; color: #1f2937; border-bottom: 2px solid #3B82F6; padding-bottom: 5px; margin-bottom: 15px;">Experience</h2>
            <div style="margin-bottom: 20px;">
              <h3 style="font-size: 16px; font-weight: 600; color: #1f2937; margin: 0;">Tech Corp Inc.</h3>
              <p style="color: #3B82F6; font-weight: 500; margin: 2px 0;">Senior Software Engineer • 2020 - Present</p>
              <p style="color: #4b5563; line-height: 1.5; margin-top: 8px;">Led development of microservices architecture...</p>
            </div>
          </div>
        </div>
      `,
      businessCard: `
        <div style="width: 350px; height: 200px; background: linear-gradient(135deg, #3B82F6, #1E40AF); border-radius: 12px; padding: 30px; color: white; font-family: 'Segoe UI', sans-serif; position: relative; box-shadow: 0 10px 25px rgba(59, 130, 246, 0.3);">
          <div style="position: absolute; top: 20px; right: 20px; width: 40px; height: 40px; background: rgba(255,255,255,0.2); border-radius: 50%;"></div>
          <h2 style="font-size: 24px; font-weight: 700; margin: 0 0 5px 0;">John Doe</h2>
          <p style="font-size: 14px; opacity: 0.9; margin: 0 0 20px 0;">Senior Software Engineer</p>
          <div style="font-size: 12px; line-height: 1.6; opacity: 0.8;">
            <p style="margin: 2px 0;">📧 john@example.com</p>
            <p style="margin: 2px 0;">📱 +1 (555) 123-4567</p>
            <p style="margin: 2px 0;">🌐 johndoe.com</p>
          </div>
        </div>
      `,
      emailSignature: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 400px; padding: 20px; border-left: 3px solid #3B82F6; background: #f8fafc;">
          <h3 style="font-size: 18px; font-weight: 600; color: #1f2937; margin: 0 0 5px 0;">John Doe</h3>
          <p style="font-size: 14px; color: #3B82F6; margin: 0 0 10px 0;">Senior Software Engineer</p>
          <p style="font-size: 12px; color: #6b7280; margin: 0 0 8px 0;">Tech Corp Inc. | Engineering Department</p>
          <div style="font-size: 11px; color: #9ca3af; line-height: 1.4;">
            <p style="margin: 1px 0;">📧 john@example.com</p>
            <p style="margin: 1px 0;">📱 +1 (555) 123-4567</p>
            <p style="margin: 1px 0;">🔗 linkedin.com/in/johndoe</p>
          </div>
        </div>
      `,
    },
  },
  {
    id: "classic",
    name: "Classic",
    description: "Elegant and traditional",
    colors: ["#1F2937", "#374151", "#F9FAFB"],
    features: ["Traditional layout", "Serif fonts", "Professional styling"],
    previews: {
      resume: `
        <div style="font-family: 'Times New Roman', serif; max-width: 600px; margin: 0 auto; padding: 40px; background: white; color: #1f2937;">
          <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #1f2937; padding-bottom: 20px;">
            <h1 style="font-size: 36px; font-weight: 700; color: #1f2937; margin: 0 0 10px 0;">JOHN DOE</h1>
            <p style="font-size: 16px; color: #374151; margin: 5px 0;">Senior Software Engineer</p>
            <p style="color: #6b7280; margin: 5px 0;">john@example.com • +1 (555) 123-4567 • New York, NY</p>
          </div>
          <div style="margin-bottom: 25px;">
            <h2 style="font-size: 18px; color: #1f2937; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 15px;">Professional Summary</h2>
            <p style="color: #4b5563; line-height: 1.7; text-align: justify;">Experienced software engineer with 5+ years developing scalable web applications...</p>
          </div>
          <div style="margin-bottom: 25px;">
            <h2 style="font-size: 18px; color: #1f2937; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 15px;">Experience</h2>
            <div style="margin-bottom: 20px;">
              <div style="display: flex; justify-content: space-between; align-items: baseline;">
                <h3 style="font-size: 16px; font-weight: 600; color: #1f2937; margin: 0;">Tech Corp Inc.</h3>
                <span style="color: #6b7280; font-size: 14px;">2020 - Present</span>
              </div>
              <p style="color: #374151; font-style: italic; margin: 2px 0;">Senior Software Engineer</p>
              <p style="color: #4b5563; line-height: 1.6; margin-top: 8px;">Led development of microservices architecture...</p>
            </div>
          </div>
        </div>
      `,
      businessCard: `
        <div style="width: 350px; height: 200px; background: #f9fafb; border: 2px solid #1f2937; padding: 30px; color: #1f2937; font-family: 'Times New Roman', serif; position: relative;">
          <div style="position: absolute; top: 15px; right: 15px; width: 50px; height: 50px; border: 2px solid #1f2937; display: flex; align-items: center; justify-content: center; font-weight: bold;">JD</div>
          <h2 style="font-size: 22px; font-weight: 700; margin: 0 0 5px 0; text-transform: uppercase; letter-spacing: 1px;">John Doe</h2>
          <p style="font-size: 14px; color: #374151; margin: 0 0 25px 0; font-style: italic;">Senior Software Engineer</p>
          <div style="font-size: 12px; line-height: 1.8; color: #1f2937;">
            <p style="margin: 2px 0;">Email: john@example.com</p>
            <p style="margin: 2px 0;">Phone: +1 (555) 123-4567</p>
            <p style="margin: 2px 0;">Web: johndoe.com</p>
          </div>
        </div>
      `,
      emailSignature: `
        <div style="font-family: 'Times New Roman', serif; max-width: 400px; padding: 20px; border: 1px solid #d1d5db; background: white;">
          <h3 style="font-size: 18px; font-weight: 700; color: #1f2937; margin: 0 0 5px 0; text-transform: uppercase; letter-spacing: 0.5px;">John Doe</h3>
          <p style="font-size: 14px; color: #374151; margin: 0 0 10px 0; font-style: italic;">Senior Software Engineer</p>
          <p style="font-size: 12px; color: #6b7280; margin: 0 0 15px 0;">Tech Corp Inc. | Engineering Department</p>
          <div style="font-size: 11px; color: #1f2937; line-height: 1.6; border-top: 1px solid #e5e7eb; padding-top: 10px;">
            <p style="margin: 2px 0;">Email: john@example.com</p>
            <p style="margin: 2px 0;">Phone: +1 (555) 123-4567</p>
            <p style="margin: 2px 0;">LinkedIn: linkedin.com/in/johndoe</p>
          </div>
        </div>
      `,
    },
  },
  {
    id: "creative",
    name: "Creative",
    description: "Colorful and innovative",
    colors: ["#7C3AED", "#A855F7", "#F3E8FF"],
    features: ["Bold colors", "Creative layouts", "Modern typography"],
    previews: {
      resume: `
        <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px; background: linear-gradient(135deg, #f3e8ff, #faf5ff); color: #1f2937;">
          <div style="background: linear-gradient(135deg, #7C3AED, #A855F7); color: white; padding: 30px; border-radius: 20px; margin-bottom: 30px; text-align: center;">
            <h1 style="font-size: 32px; font-weight: 700; margin: 0 0 10px 0;">John Doe</h1>
            <p style="font-size: 18px; opacity: 0.9; margin: 5px 0;">Senior Software Engineer</p>
            <p style="opacity: 0.8; margin: 5px 0;">john@example.com • +1 (555) 123-4567</p>
          </div>
          <div style="background: white; padding: 25px; border-radius: 15px; margin-bottom: 20px; box-shadow: 0 4px 15px rgba(124, 58, 237, 0.1);">
            <h2 style="font-size: 20px; color: #7C3AED; margin-bottom: 15px; display: flex; align-items: center;">
              <span style="width: 8px; height: 8px; background: #A855F7; border-radius: 50%; margin-right: 10px;"></span>
              Professional Summary
            </h2>
            <p style="color: #4b5563; line-height: 1.6;">Experienced software engineer with 5+ years developing scalable web applications...</p>
          </div>
          <div style="background: white; padding: 25px; border-radius: 15px; box-shadow: 0 4px 15px rgba(124, 58, 237, 0.1);">
            <h2 style="font-size: 20px; color: #7C3AED; margin-bottom: 15px; display: flex; align-items: center;">
              <span style="width: 8px; height: 8px; background: #A855F7; border-radius: 50%; margin-right: 10px;"></span>
              Experience
            </h2>
            <div style="border-left: 3px solid #A855F7; padding-left: 20px;">
              <h3 style="font-size: 16px; font-weight: 600; color: #1f2937; margin: 0;">Tech Corp Inc.</h3>
              <p style="color: #7C3AED; font-weight: 500; margin: 2px 0;">Senior Software Engineer • 2020 - Present</p>
              <p style="color: #4b5563; line-height: 1.5; margin-top: 8px;">Led development of microservices architecture...</p>
            </div>
          </div>
        </div>
      `,
      businessCard: `
        <div style="width: 350px; height: 200px; background: linear-gradient(45deg, #7C3AED, #A855F7, #EC4899); border-radius: 20px; padding: 30px; color: white; font-family: 'Arial', sans-serif; position: relative; overflow: hidden;">
          <div style="position: absolute; top: -20px; right: -20px; width: 80px; height: 80px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
          <div style="position: absolute; bottom: -30px; left: -30px; width: 100px; height: 100px; background: rgba(255,255,255,0.05); border-radius: 50%;"></div>
          <div style="position: relative; z-index: 2;">
            <h2 style="font-size: 24px; font-weight: 700; margin: 0 0 5px 0;">John Doe</h2>
            <p style="font-size: 14px; opacity: 0.9; margin: 0 0 20px 0; background: rgba(255,255,255,0.2); padding: 5px 10px; border-radius: 15px; display: inline-block;">Senior Software Engineer</p>
            <div style="font-size: 12px; line-height: 1.6;">
              <p style="margin: 3px 0; display: flex; align-items: center;"><span style="margin-right: 8px;">✉️</span> john@example.com</p>
              <p style="margin: 3px 0; display: flex; align-items: center;"><span style="margin-right: 8px;">📱</span> +1 (555) 123-4567</p>
              <p style="margin: 3px 0; display: flex; align-items: center;"><span style="margin-right: 8px;">🌐</span> johndoe.com</p>
            </div>
          </div>
        </div>
      `,
      emailSignature: `
        <div style="font-family: 'Arial', sans-serif; max-width: 400px; padding: 20px; background: linear-gradient(135deg, #f3e8ff, #faf5ff); border-radius: 15px; border-left: 4px solid #7C3AED;">
          <div style="display: flex; align-items: center; margin-bottom: 10px;">
            <div style="width: 40px; height: 40px; background: linear-gradient(135deg, #7C3AED, #A855F7); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; margin-right: 15px;">JD</div>
            <div>
              <h3 style="font-size: 18px; font-weight: 600; color: #1f2937; margin: 0;">John Doe</h3>
              <p style="font-size: 14px; color: #7C3AED; margin: 0;">Senior Software Engineer</p>
            </div>
          </div>
          <p style="font-size: 12px; color: #6b7280; margin: 0 0 10px 0;">Tech Corp Inc. | Engineering Department</p>
          <div style="font-size: 11px; color: #4b5563; line-height: 1.4;">
            <p style="margin: 2px 0;">📧 john@example.com</p>
            <p style="margin: 2px 0;">📱 +1 (555) 123-4567</p>
            <p style="margin: 2px 0;">🔗 linkedin.com/in/johndoe</p>
          </div>
        </div>
      `,
    },
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Simple and focused",
    colors: ["#000000", "#6B7280", "#FFFFFF"],
    features: ["Ultra-clean design", "Lots of whitespace", "Monochrome palette"],
    previews: {
      resume: `
        <div style="font-family: 'Helvetica', sans-serif; max-width: 600px; margin: 0 auto; padding: 60px 40px; background: white; color: #000;">
          <div style="margin-bottom: 50px;">
            <h1 style="font-size: 48px; font-weight: 300; color: #000; margin: 0; letter-spacing: -1px;">John Doe</h1>
            <p style="font-size: 16px; color: #6b7280; margin: 10px 0 0 0;">Senior Software Engineer</p>
          </div>
          <div style="margin-bottom: 40px;">
            <p style="color: #6b7280; line-height: 1.8; font-size: 14px;">john@example.com</p>
            <p style="color: #6b7280; line-height: 1.8; font-size: 14px;">+1 (555) 123-4567</p>
            <p style="color: #6b7280; line-height: 1.8; font-size: 14px;">New York, NY</p>
          </div>
          <div style="margin-bottom: 40px;">
            <h2 style="font-size: 14px; color: #000; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 20px; font-weight: 400;">Summary</h2>
            <p style="color: #000; line-height: 1.8; font-size: 14px;">Experienced software engineer with 5+ years developing scalable web applications...</p>
          </div>
          <div>
            <h2 style="font-size: 14px; color: #000; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 20px; font-weight: 400;">Experience</h2>
            <div style="margin-bottom: 30px;">
              <p style="font-size: 14px; color: #000; margin: 0; font-weight: 500;">Tech Corp Inc.</p>
              <p style="font-size: 12px; color: #6b7280; margin: 5px 0;">2020 - Present</p>
              <p style="color: #000; line-height: 1.8; font-size: 14px; margin-top: 10px;">Led development of microservices architecture...</p>
            </div>
          </div>
        </div>
      `,
      businessCard: `
        <div style="width: 350px; height: 200px; background: white; border: 1px solid #e5e7eb; padding: 40px; color: #000; font-family: 'Helvetica', sans-serif;">
          <h2 style="font-size: 20px; font-weight: 300; margin: 0 0 5px 0; letter-spacing: -0.5px;">John Doe</h2>
          <p style="font-size: 12px; color: #6b7280; margin: 0 0 30px 0; text-transform: uppercase; letter-spacing: 1px;">Senior Software Engineer</p>
          <div style="font-size: 11px; line-height: 2; color: #000;">
            <p style="margin: 0;">john@example.com</p>
            <p style="margin: 0;">+1 (555) 123-4567</p>
            <p style="margin: 0;">johndoe.com</p>
          </div>
        </div>
      `,
      emailSignature: `
        <div style="font-family: 'Helvetica', sans-serif; max-width: 300px; padding: 20px 0;">
          <h3 style="font-size: 16px; font-weight: 300; color: #000; margin: 0 0 2px 0;">John Doe</h3>
          <p style="font-size: 12px; color: #6b7280; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 0.5px;">Senior Software Engineer</p>
          <div style="font-size: 11px; color: #000; line-height: 1.8;">
            <p style="margin: 0;">john@example.com</p>
            <p style="margin: 0;">+1 (555) 123-4567</p>
            <p style="margin: 0;">linkedin.com/in/johndoe</p>
          </div>
        </div>
      `,
    },
  },
  {
    id: "corporate",
    name: "Corporate",
    description: "Professional and serious",
    colors: ["#1E3A8A", "#3730A3", "#EFF6FF"],
    features: ["Business-focused", "Conservative design", "Navy blue theme"],
    previews: {
      resume: `
        <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px; background: white; color: #1f2937;">
          <div style="background: #1E3A8A; color: white; padding: 30px; margin: -40px -40px 30px -40px;">
            <h1 style="font-size: 28px; font-weight: 700; margin: 0 0 10px 0;">JOHN DOE</h1>
            <p style="font-size: 16px; opacity: 0.9; margin: 0;">Senior Software Engineer</p>
            <div style="margin-top: 15px; font-size: 14px; opacity: 0.8;">
              <span style="margin-right: 20px;">john@example.com</span>
              <span style="margin-right: 20px;">+1 (555) 123-4567</span>
              <span>New York, NY</span>
            </div>
          </div>
          <div style="margin-bottom: 25px;">
            <h2 style="font-size: 18px; color: #1E3A8A; margin-bottom: 15px; padding-bottom: 5px; border-bottom: 2px solid #EFF6FF; font-weight: 600;">PROFESSIONAL SUMMARY</h2>
            <p style="color: #4b5563; line-height: 1.6;">Experienced software engineer with 5+ years developing scalable web applications...</p>
          </div>
          <div style="margin-bottom: 25px;">
            <h2 style="font-size: 18px; color: #1E3A8A; margin-bottom: 15px; padding-bottom: 5px; border-bottom: 2px solid #EFF6FF; font-weight: 600;">PROFESSIONAL EXPERIENCE</h2>
            <div style="margin-bottom: 20px;">
              <div style="background: #EFF6FF; padding: 15px; border-left: 4px solid #1E3A8A;">
                <h3 style="font-size: 16px; font-weight: 600; color: #1E3A8A; margin: 0;">Tech Corp Inc.</h3>
                <p style="color: #3730A3; font-weight: 500; margin: 5px 0;">Senior Software Engineer | 2020 - Present</p>
                <p style="color: #4b5563; line-height: 1.5; margin-top: 10px;">Led development of microservices architecture...</p>
              </div>
            </div>
          </div>
        </div>
      `,
      businessCard: `
        <div style="width: 350px; height: 200px; background: #1E3A8A; padding: 30px; color: white; font-family: 'Arial', sans-serif; position: relative;">
          <div style="position: absolute; top: 0; right: 0; width: 0; height: 0; border-left: 60px solid transparent; border-top: 60px solid #3730A3;"></div>
          <h2 style="font-size: 22px; font-weight: 700; margin: 0 0 5px 0;">JOHN DOE</h2>
          <p style="font-size: 14px; opacity: 0.9; margin: 0 0 25px 0; text-transform: uppercase; letter-spacing: 1px;">Senior Software Engineer</p>
          <div style="font-size: 12px; line-height: 1.8;">
            <p style="margin: 3px 0;">📧 john@example.com</p>
            <p style="margin: 3px 0;">📱 +1 (555) 123-4567</p>
            <p style="margin: 3px 0;">🌐 johndoe.com</p>
          </div>
          <div style="position: absolute; bottom: 15px; right: 20px; font-size: 10px; opacity: 0.7; text-transform: uppercase; letter-spacing: 1px;">Tech Corp Inc.</div>
        </div>
      `,
      emailSignature: `
        <div style="font-family: 'Arial', sans-serif; max-width: 400px; padding: 20px; background: #EFF6FF; border: 1px solid #1E3A8A;">
          <div style="border-bottom: 2px solid #1E3A8A; padding-bottom: 10px; margin-bottom: 15px;">
            <h3 style="font-size: 18px; font-weight: 700; color: #1E3A8A; margin: 0;">JOHN DOE</h3>
            <p style="font-size: 14px; color: #3730A3; margin: 2px 0; font-weight: 500;">Senior Software Engineer</p>
          </div>
          <p style="font-size: 12px; color: #1E3A8A; margin: 0 0 10px 0; font-weight: 600;">TECH CORP INC. | ENGINEERING DEPARTMENT</p>
          <div style="font-size: 11px; color: #4b5563; line-height: 1.6;">
            <p style="margin: 2px 0;"><strong>Email:</strong> john@example.com</p>
            <p style="margin: 2px 0;"><strong>Phone:</strong> +1 (555) 123-4567</p>
            <p style="margin: 2px 0;"><strong>LinkedIn:</strong> linkedin.com/in/johndoe</p>
          </div>
        </div>
      `,
    },
  },
  {
    id: "vibrant",
    name: "Vibrant",
    description: "Energetic and dynamic",
    colors: ["#DC2626", "#EA580C", "#FEF2F2"],
    features: ["Bold colors", "High contrast", "Eye-catching design"],
    previews: {
      resume: `
        <div style="font-family: 'Arial', sans-serif; max-width: 600px; margin: 0 auto; padding: 40px; background: linear-gradient(135deg, #fef2f2, #fff7ed); color: #1f2937;">
          <div style="background: linear-gradient(135deg, #DC2626, #EA580C); color: white; padding: 30px; border-radius: 25px; margin-bottom: 30px; position: relative; overflow: hidden;">
            <div style="position: absolute; top: -50px; right: -50px; width: 150px; height: 150px; background: rgba(255,255,255,0.1); border-radius: 50%;"></div>
            <h1 style="font-size: 32px; font-weight: 700; margin: 0 0 10px 0; position: relative; z-index: 2;">John Doe</h1>
            <p style="font-size: 18px; opacity: 0.9; margin: 5px 0; position: relative; z-index: 2;">Senior Software Engineer</p>
            <p style="opacity: 0.8; margin: 5px 0; position: relative; z-index: 2;">john@example.com • +1 (555) 123-4567</p>
          </div>
          <div style="background: white; padding: 25px; border-radius: 20px; margin-bottom: 20px; box-shadow: 0 8px 25px rgba(220, 38, 38, 0.1); border-left: 5px solid #DC2626;">
            <h2 style="font-size: 20px; color: #DC2626; margin-bottom: 15px; display: flex; align-items: center;">
              <span style="width: 12px; height: 12px; background: linear-gradient(45deg, #DC2626, #EA580C); border-radius: 50%; margin-right: 10px;"></span>
              Professional Summary
            </h2>
            <p style="color: #4b5563; line-height: 1.6;">Experienced software engineer with 5+ years developing scalable web applications...</p>
          </div>
          <div style="background: white; padding: 25px; border-radius: 20px; box-shadow: 0 8px 25px rgba(220, 38, 38, 0.1); border-left: 5px solid #EA580C;">
            <h2 style="font-size: 20px; color: #DC2626; margin-bottom: 15px; display: flex; align-items: center;">
              <span style="width: 12px; height: 12px; background: linear-gradient(45deg, #DC2626, #EA580C); border-radius: 50%; margin-right: 10px;"></span>
              Experience
            </h2>
            <div style="background: linear-gradient(135deg, #fef2f2, #fff7ed); padding: 20px; border-radius: 15px; border-left: 4px solid #DC2626;">
              <h3 style="font-size: 16px; font-weight: 600; color: #1f2937; margin: 0;">Tech Corp Inc.</h3>
              <p style="color: #DC2626; font-weight: 500; margin: 2px 0;">Senior Software Engineer • 2020 - Present</p>
              <p style="color: #4b5563; line-height: 1.5; margin-top: 8px;">Led development of microservices architecture...</p>
            </div>
          </div>
        </div>
      `,
      businessCard: `
        <div style="width: 350px; height: 200px; background: linear-gradient(135deg, #DC2626, #EA580C, #F97316); border-radius: 25px; padding: 30px; color: white; font-family: 'Arial', sans-serif; position: relative; overflow: hidden;">
          <div style="position: absolute; top: -30px; right: -30px; width: 120px; height: 120px; background: rgba(255,255,255,0.1); border-radius: 50%; transform: rotate(45deg);"></div>
          <div style="position: absolute; bottom: -40px; left: -40px; width: 140px; height: 140px; background: rgba(255,255,255,0.05); border-radius: 50%;"></div>
          <div style="position: relative; z-index: 2;">
            <div style="background: rgba(255,255,255,0.2); padding: 15px; border-radius: 15px; margin-bottom: 15px; backdrop-filter: blur(10px);">
              <h2 style="font-size: 24px; font-weight: 700; margin: 0;">John Doe</h2>
              <p style="font-size: 14px; opacity: 0.9; margin: 5px 0;">Senior Software Engineer</p>
            </div>
            <div style="font-size: 12px; line-height: 1.8;">
              <p style="margin: 3px 0; display: flex; align-items: center;"><span style="margin-right: 8px; font-size: 14px;">✉️</span> john@example.com</p>
              <p style="margin: 3px 0; display: flex; align-items: center;"><span style="margin-right: 8px; font-size: 14px;">📱</span> +1 (555) 123-4567</p>
              <p style="margin: 3px 0; display: flex; align-items: center;"><span style="margin-right: 8px; font-size: 14px;">🌐</span> johndoe.com</p>
            </div>
          </div>
        </div>
      `,
      emailSignature: `
        <div style="font-family: 'Arial', sans-serif; max-width: 400px; padding: 25px; background: linear-gradient(135deg, #fef2f2, #fff7ed); border-radius: 20px; border-left: 5px solid #DC2626; box-shadow: 0 4px 15px rgba(220, 38, 38, 0.1);">
          <div style="display: flex; align-items: center; margin-bottom: 15px;">
            <div style="width: 50px; height: 50px; background: linear-gradient(135deg, #DC2626, #EA580C); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 18px; margin-right: 15px; box-shadow: 0 4px 10px rgba(220, 38, 38, 0.3);">JD</div>
            <div>
              <h3 style="font-size: 18px; font-weight: 700; color: #1f2937; margin: 0;">John Doe</h3>
              <p style="font-size: 14px; color: #DC2626; margin: 0; font-weight: 500;">Senior Software Engineer</p>
            </div>
          </div>
          <p style="font-size: 12px; color: #6b7280; margin: 0 0 12px 0; font-weight: 500;">Tech Corp Inc. | Engineering Department</p>
          <div style="font-size: 11px; color: #4b5563; line-height: 1.6; background: white; padding: 10px; border-radius: 10px;">
            <p style="margin: 2px 0;">📧 john@example.com</p>
            <p style="margin: 2px 0;">📱 +1 (555) 123-4567</p>
            <p style="margin: 2px 0;">🔗 linkedin.com/in/johndoe</p>
          </div>
        </div>
      `,
    },
  },
]

export default function StylesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedTypes = searchParams.getAll("types") as DocumentType[]

  const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])
  const [previewStyle, setPreviewStyle] = useState<StyleType>(styles[0].id as StyleType)
  const [previewType, setPreviewType] = useState<DocumentType>((selectedTypes[0] || "resume") as DocumentType)
  const maxStyles = 3

  const handleStyleToggle = (styleId: StyleType) => {
    setSelectedStyles((prev) => {
      if (prev.includes(styleId)) {
        return prev.filter((id) => id !== styleId)
      } else if (prev.length < maxStyles) {
        return [...prev, styleId]
      }
      return prev
    })
  }

  const handleContinue = () => {
    if (selectedStyles.length === 0) return

    // Save selected styles
    localStorage.setItem("selectedStyles", JSON.stringify(selectedStyles))

    const params = new URLSearchParams()
    selectedTypes.forEach((type) => params.append("types", type))
    router.push(`/checkout?${params.toString()}`)
  }

  const getPreviewContent = (styleId: StyleType, type: DocumentType) => {
    const style = styles.find((s) => s.id === styleId)
    if (!style) return ""

    const typeKey = type === "business-card" ? "businessCard" : type === "email-signature" ? "emailSignature" : "resume"
    return style.previews[typeKey as keyof typeof style.previews] || ""
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="outline" onClick={() => router.back()} className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Palette className="h-8 w-8" />
              Choose Your Styles
            </h1>
            <p className="text-gray-600 dark:text-gray-400">Select up to {maxStyles} styles for your documents</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Style Selection */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-blue-900 dark:text-blue-100">
                      Styles selected: {selectedStyles.length}/{maxStyles}
                    </h3>
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      Each style will generate 3 unique variations of your documents
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {selectedStyles.map((styleId) => {
                      const style = styles.find((s) => s.id === styleId)
                      return (
                        <Badge key={styleId} variant="default" className="bg-blue-600">
                          {style?.name}
                        </Badge>
                      )
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-2 gap-6">
              {styles.map((style) => {
                const isSelected = selectedStyles.includes(style.id)
                const canSelect = selectedStyles.length < maxStyles || isSelected

                return (
                  <Card
                    key={style.id}
                    className={`cursor-pointer transition-all duration-300 hover:shadow-lg ${
                      isSelected
                        ? "ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-lg transform scale-105"
                        : canSelect
                          ? "hover:shadow-lg hover:-translate-y-1"
                          : "opacity-50 cursor-not-allowed"
                    }`}
                    onClick={() => canSelect && handleStyleToggle(style.id)}
                  >
                    <CardHeader className="relative">
                      {isSelected && (
                        <div className="absolute top-3 right-3 bg-blue-500 text-white rounded-full p-1.5 shadow-lg">
                          <Check className="h-4 w-4" />
                        </div>
                      )}
                      <CardTitle className="text-lg flex items-center justify-between">
                        {style.name}
                        {!canSelect && !isSelected && (
                          <Badge variant="secondary" className="text-xs">
                            Max reached
                          </Badge>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-gray-600 dark:text-gray-400">{style.description}</p>

                      <div className="space-y-2">
                        <div className="flex gap-2">
                          {style.colors.map((color, index) => (
                            <div
                              key={index}
                              className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>

                        <div className="space-y-1">
                          {style.features.map((feature, index) => (
                            <div key={index} className="flex items-center gap-2 text-xs text-gray-500">
                              <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                              {feature}
                            </div>
                          ))}
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPreviewStyle(style.id)
                        }}
                      >
                        <Eye className="h-3 w-3 mr-2" />
                        Preview Style
                      </Button>
                    </CardContent>
                  </Card>
                )
              })}
            </div>

            <div className="flex justify-between items-center">
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Each selected style will generate 3 unique variations of your documents using AI
              </div>
              <Button
                onClick={handleContinue}
                size="lg"
                className="flex items-center gap-2"
                disabled={selectedStyles.length === 0}
              >
                Continue to Checkout
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="space-y-6">
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Live Preview
                </CardTitle>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  See how your documents will look in different styles
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Document Type Tabs */}
                <Tabs value={previewType} onValueChange={setPreviewType}>
                  <TabsList className="grid w-full grid-cols-3">
                    {selectedTypes.map((type) => {
                      const option = {
                        resume: { title: "Resume", icon: FileText },
                        "business-card": { title: "Card", icon: CreditCard },
                        "email-signature": { title: "Email", icon: Mail },
                      }[type]

                      if (!option) return null
                      const Icon = option.icon

                      return (
                        <TabsTrigger key={type} value={type} className="flex items-center gap-1">
                          <Icon className="h-3 w-3" />
                          {option.title}
                        </TabsTrigger>
                      )
                    })}
                  </TabsList>

                  {selectedTypes.map((type) => (
                    <TabsContent key={type} value={type} className="space-y-4">
                      {/* Style Selection for Preview */}
                      <div className="flex gap-2 flex-wrap">
                        {styles.map((style) => (
                          <Button
                            key={style.id}
                            variant={previewStyle === style.id ? "default" : "outline"}
                            size="sm"
                            onClick={() => setPreviewStyle(style.id)}
                            className="text-xs"
                          >
                            {style.name}
                          </Button>
                        ))}
                      </div>

                      {/* Preview Content */}
                      <div className="border rounded-lg p-4 bg-white dark:bg-gray-800 min-h-[400px] overflow-auto">
                        <div
                          className="transform scale-75 origin-top-left"
                          style={{ width: "133.33%" }}
                          dangerouslySetInnerHTML={{
                            __html: getPreviewContent(previewStyle, type),
                          }}
                        />
                      </div>

                      <div className="text-xs text-gray-500 text-center">
                        Preview of {styles.find((s) => s.id === previewStyle)?.name} style
                      </div>
                    </TabsContent>
                  ))}
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

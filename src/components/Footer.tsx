"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Phone, Mail, MapPin, MessageSquare } from "lucide-react";
import styles from "./Footer.module.css";

function FacebookIcon({ size = 18 }: { size?: number }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

export default function Footer() {
  const [currentYear, setCurrentYear] = useState<number>(2025);

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);

  return (
    <footer className={styles.footer} role="contentinfo" id="main-footer">
      <div className="container">
        <div className={styles.grid}>
          {/* Col 1: About & Socials */}
          <div className={styles.col}>
            <div className={styles.logoBranding} id="footer-branding-title">
              <img 
                src="/logo dark.webp" 
                alt="Creek View Inn Logo" 
                className={styles.footerLogoDark} 
              />
              <img 
                src="/logo light.webp" 
                alt="Creek View Inn Logo" 
                className={styles.footerLogoLight} 
              />
              <div className={styles.logoTextContainer}>
                <span className={styles.logoTextMain}>Creek View Inn</span>
                <span className={styles.logoTextSub}>Nuwara Eliya</span>
              </div>
            </div>
            <p className={styles.aboutText}>
              Elevating the art of luxury hospitality in the heart of Nuwara Eliya. 
              Embrace nature, comfort, and unmatched serenity.
            </p>
            <div className={styles.socials} id="footer-social-links">
              <a
                href="https://web.facebook.com/profile.php?id=100069069011671"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialIcon}
                aria-label="Facebook Profile"
                id="footer-social-facebook"
              >
                <FacebookIcon size={18} />
              </a>
              <a
                href="https://wa.me/+94765235639/?text=Hello%20there!"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialIcon}
                aria-label="WhatsApp Chat"
                id="footer-social-whatsapp"
              >
                <MessageSquare size={18} />
              </a>
              <a
                href="mailto:creekviewiinn@gmail.com"
                className={styles.socialIcon}
                aria-label="Send Email"
                id="footer-social-email"
              >
                <Mail size={18} />
              </a>
            </div>
          </div>

          {/* Col 2: Navigation Links */}
          <div className={styles.col}>
            <h4>Quick Links</h4>
            <ul className={styles.linksList} id="footer-quick-links">
              <li>
                <Link href="/about" className={styles.footerLink}>
                  Our Story
                </Link>
              </li>
              <li>
                <Link href="/rooms" className={styles.footerLink}>
                  Luxury Rooms
                </Link>
              </li>
              <li>
                <Link href="/restaurant" className={styles.footerLink}>
                  Dining Experience
                </Link>
              </li>
              <li>
                <Link href="/travel-guide" className={styles.footerLink}>
                  Travel Guide
                </Link>
              </li>
              <li>
                <Link href="/reservation" className={styles.footerLink}>
                  Reservations
                </Link>
              </li>
              <li>
                <Link href="/vehicle-rental" className={styles.footerLink}>
                  Vehicle Rentals
                </Link>
              </li>
              <li>
                <Link href="/contact" className={styles.footerLink}>
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Contact Info */}
          <div className={styles.col}>
            <h4>Get In Touch</h4>
            <ul className={styles.contactInfo} id="footer-contact-details">
              <li>
                <MapPin className={styles.contactIcon} size={18} />
                <span>Creek View Inn, Nuwara Eliya, Sri Lanka</span>
              </li>
              <li>
                <Phone className={styles.contactIcon} size={18} />
                <a href="tel:+94765235639" className={styles.footerLink}>
                  +94 76 523 5639
                </a>
              </li>
              <li>
                <Mail className={styles.contactIcon} size={18} />
                <a href="mailto:creekviewiinn@gmail.com" className={styles.footerLink}>
                  creekviewiinn@gmail.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <hr className={styles.divider} />

        <div className={styles.bottom}>
          <p id="footer-copyright-text">
            &copy; {currentYear} Creek View Inn. All rights reserved. Powered by{" "}
            <a
              href="https://www.alyxra.com/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.poweredByLink}
            >
              ALYXRA
            </a>
          </p>
          <div className={styles.bottomLinks} id="footer-legal-links">
            <Link href="/admin/login" className={styles.footerLink} style={{ fontSize: '0.8rem', opacity: 0.5 }}>
              Staff Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

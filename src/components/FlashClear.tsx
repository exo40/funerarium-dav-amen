'use client';
import { useEffect } from 'react';

export function FlashClear() {
  useEffect(() => { document.cookie = 'flash=; Max-Age=0; path=/'; }, []);
  return null;
}

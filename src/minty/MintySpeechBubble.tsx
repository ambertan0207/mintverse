import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import MintyCharacter from './MintyCharacter'
import type { MintyMood } from './types'

export default function MintySpeechBubble({ message, mood, small = false, important = false, animations = true, testMode = false, onClose }: { message: string; mood: MintyMood; small?: boolean; important?: boolean; animations?: boolean; testMode?: boolean; onClose: () => void }) {
  return <AnimatePresence><motion.div className={`minty-popup ${important ? 'important' : ''}`} initial={{ opacity: 0, x: 45 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 45 }}><button className="minty-popup-close" onClick={onClose} aria-label="關閉 MINTY 對話泡泡"><X size={14} /></button><MintyCharacter mood={mood} small={small} animations={animations} testMode={testMode} /><p>{message}</p></motion.div></AnimatePresence>
}

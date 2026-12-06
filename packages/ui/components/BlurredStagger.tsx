import { motion } from 'motion/react';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.018 },
  },
};

const letter = {
  hidden: { opacity: 0, filter: 'blur(8px)' },
  show: { opacity: 1, filter: 'blur(0px)' },
};

type BlurredStaggerProps = {
  text: string;
  className?: string;
  duration?: number;
};

export function BlurredStagger({
  className,
  duration = 0.3,
  text,
}: BlurredStaggerProps) {
  return (
    <motion.span
      variants={container}
      initial="hidden"
      animate="show"
      className={className}
    >
      {text.split('').map((char, i) => (
        <motion.span key={i} variants={letter} transition={{ duration }}>
          {char === ' ' ? ' ' : char}
        </motion.span>
      ))}
    </motion.span>
  );
}

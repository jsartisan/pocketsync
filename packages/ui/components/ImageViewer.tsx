'use client';

import { IconX } from '@tabler/icons-react';
import { Modal, ModalOverlay } from 'react-aria-components';

import { useWindowEvent } from '../hooks/useGlobalEvent';
import { useImageZoomState } from '../hooks/useImageZoomState';
import { stepZoomBy, ZOOM_FIT } from '../lib/image-zoom';
import { swallowMomentumWheel } from '../lib/swallowMomentumWheel';
import { cn } from '../lib/utils';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { ImageZoomStage } from './ImageZoomStage';

export interface ImageViewerProps {
  src: string;
  alt: string;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * One picture, full screen, on a dark overlay. It zooms the way
 * `ImageZoomStage` does, and the `=`, `-` and `0` keys zoom in, zoom out and
 * reset. Escape, the close button and a click outside the picture close it.
 */
export function ImageViewer({ alt, isOpen, onClose, src }: ImageViewerProps) {
  const zoomState = useImageZoomState(src);
  const { setZoom } = zoomState;

  const close = () => {
    swallowMomentumWheel();
    onClose();
  };

  useWindowEvent(
    'keydown',
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === '=' || event.key === '+') {
        setZoom((z) => stepZoomBy(z, 1), { smooth: true });
      } else if (event.key === '-') {
        setZoom((z) => stepZoomBy(z, -1), { smooth: true });
      } else if (event.key === '0') {
        setZoom(ZOOM_FIT, { smooth: true });
      }
    },
    { enabled: isOpen },
  );

  return (
    <ModalOverlay
      isOpen={isOpen}
      onOpenChange={(open) => !open && close()}
      className={({ isEntering, isExiting }) =>
        cn(
          'dark bg-background fixed inset-0 z-50 flex',
          isEntering && 'animate-in fade-in duration-200 ease-out',
          isExiting && 'animate-out fade-out duration-150 ease-out',
        )
      }
    >
      <Modal className="size-full outline-none">
        <Dialog
          aria-label={alt}
          onClick={close}
          className="dark text-foreground flex size-full cursor-zoom-out flex-col bg-transparent p-0 outline-none"
          style={{ colorScheme: 'dark' }}
        >
          <div className="flex shrink-0 justify-end p-2">
            <span onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close image"
                onPress={close}
              >
                <Icon icon={IconX} size="sm" />
              </Button>
            </span>
          </div>
          <div className="min-h-0 flex-1 px-4 pb-4">
            <ImageZoomStage src={src} alt={alt} {...zoomState} />
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

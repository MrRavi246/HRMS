import React from 'react';
import { MasterModal, MasterModalWidth } from './MasterModal';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
  headerActions?: React.ReactNode;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  hideFooter?: boolean;
}

const mapWidth = (w?: string): MasterModalWidth => {
  if (w === 'sm') return 'sm';
  if (w === 'md') return 'md';
  if (w === 'lg') return 'lg';
  return 'xl';
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'lg',
  headerActions,
  footerLeft,
  footerRight,
  hideFooter = true,
}) => {
  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width={mapWidth(maxWidth)}
      title={title}
      description={subtitle}
      headerActions={headerActions}
      footerLeft={footerLeft}
      footerRight={footerRight}
      hideFooter={hideFooter}
    >
      {children}
    </MasterModal>
  );
};

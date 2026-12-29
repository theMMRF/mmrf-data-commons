import React from 'react';
import { Button, Tooltip } from '@mantine/core';
import { FiLock } from 'react-icons/fi';
import { GEN3_FENCE_API } from '@gen3/core';
import type { MMRFFile } from '@/core/features/files/filesSlice';
import { DOWNLOAD_DENIED, useDownloadAccess } from './useDownloadAccess';

export interface DownloadPresignedURLProps {
  file: Pick<MMRFFile, 'file_id'>;
  label: string;
  customDataTestID?: string;
  icon?: React.ReactNode;
  onDarkHeader?: boolean;
}

const DownloadPresignedURL = ({
  file,
  customDataTestID,
  label,
  icon,
  onDarkHeader = false,
}: DownloadPresignedURLProps) => {
  const reason = useDownloadAccess(file.file_id);
  const props = {
    'test-id': customDataTestID,
    color: 'primary.4',
    variant: icon ? 'outline' : 'filled',
    leftSection: icon,
  };

  if (reason) {
    const locked = onDarkHeader && reason === DOWNLOAD_DENIED;
    return (
      <Tooltip
        label={reason}
        withArrow
        events={{ hover: true, focus: true, touch: true }}
      >
        <span tabIndex={0} role="group" aria-label={reason}>
          <Button
            {...props}
            disabled
            aria-description={reason}
            leftSection={locked ? <FiLock size={15} aria-hidden /> : icon}
            style={{
              pointerEvents: 'none',
              ...(onDarkHeader && {
                backgroundColor: 'rgb(255 255 255 / 9.5%)',
                border: '1px solid rgb(255 255 255 / 39%)',
                color: 'rgb(255 255 255 / 80%)',
                borderRadius: 5,
                paddingInline: 15,
                fontWeight: 500,
              }),
            }}
          >
            {label}
          </Button>
        </span>
      </Tooltip>
    );
  }

  return (
    <Button
      {...props}
      component="a"
      href={`${GEN3_FENCE_API}/data/download/${encodeURIComponent(file.file_id)}?redirect=true&expires_in=9600`}
    >
      {label}
    </Button>
  );
};

export default DownloadPresignedURL;

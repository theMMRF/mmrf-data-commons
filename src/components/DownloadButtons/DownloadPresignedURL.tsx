import React from 'react';
import { Button, Tooltip } from '@mantine/core';
import { GEN3_FENCE_API } from '@gen3/core';
import type { MMRFFile } from '@/core/features/files/filesSlice';
import { useDownloadAccess } from './useDownloadAccess';

export interface DownloadPresignedURLProps {
  file: Pick<MMRFFile, 'file_id'>;
  label: string;
  customDataTestID?: string;
  icon?: React.ReactNode;
}

const DownloadPresignedURL = ({
  file,
  customDataTestID,
  label,
  icon,
}: DownloadPresignedURLProps) => {
  const reason = useDownloadAccess(file.file_id);
  const props = {
    'test-id': customDataTestID,
    color: 'primary.4',
    variant: icon ? 'outline' : 'filled',
    leftSection: icon,
  };

  if (reason) {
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
            style={{ pointerEvents: 'none' }}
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

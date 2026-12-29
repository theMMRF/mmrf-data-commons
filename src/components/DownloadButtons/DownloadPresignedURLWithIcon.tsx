import React from 'react';
import { DownloadIcon } from '@/utils/icons';
import DownloadPresignedURL, {
  type DownloadPresignedURLProps,
} from './DownloadPresignedURL';

const DownloadPresignedURLWithIcon = (props: DownloadPresignedURLProps) => (
  <DownloadPresignedURL
    {...props}
    icon={<DownloadIcon size={23} aria-hidden />}
  />
);

export default DownloadPresignedURLWithIcon;

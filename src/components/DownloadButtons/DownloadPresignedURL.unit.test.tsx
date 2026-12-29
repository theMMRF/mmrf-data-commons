import React from 'react';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import DownloadPresignedURL from './DownloadPresignedURL';

jest.mock('@gen3/core', () => ({
  GEN3_FENCE_API: '/user',
  GEN3_INDEXD_API: '/index',
  useGetAuthzMappingsQuery: () => ({
    currentData: {
      '/programs/study': [{ service: '*', method: 'read' }],
      '/programs/study/raw': [{ service: 'fence', method: 'read-storage' }],
      '/programs/admin': [{ service: '*', method: '*' }],
    },
  }),
}));

const button = (id: string) => (
  <DownloadPresignedURL file={{ file_id: 'dg.MMRF/' + id }} label={id} />
);

afterEach(() => {
  jest.restoreAllMocks();
});

it('checks visible rows together and requires storage access on every file path', async () => {
  const record = (id: string, ...paths: string[]) => ({
    did: 'dg.MMRF/' + id,
    urls: ['s3://bucket/object'],
    authz: paths.map((path) => '/programs/' + path),
  });
  const lookup = jest.spyOn(global, 'fetch').mockResolvedValue(
    Response.json({
      records: [
        record('allowed', 'study/raw/wgs'),
        record('admin', 'admin/project'),
        record('metadata', 'study'),
        record('sibling', 'study/raw-other'),
        record('mixed', 'study/raw', 'study'),
      ],
    }),
  );
  render(
    <MantineProvider env="test">
      {button('allowed')}
      {button('admin')}
      {button('metadata')}
      {button('sibling')}
      {button('mixed')}
      {button('hidden')}
    </MantineProvider>,
  );
  expect(screen.queryByRole('link')).toBeNull();
  expect(await screen.findByRole('link', { name: 'allowed' })).toHaveAttribute(
    'href',
    '/user/data/download/dg.MMRF%2Fallowed?redirect=true&expires_in=9600',
  );
  expect(screen.getByRole('link', { name: 'admin' })).toBeInTheDocument();
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(lookup.mock.calls[0][0]).toContain(
    '/index/index/?ids=dg.MMRF%2Fallowed',
  );
  for (const name of ['metadata', 'sibling', 'mixed', 'hidden']) {
    const control = screen.getByRole('button', { name });
    expect(control).toBeDisabled();
    expect(control).toHaveAccessibleDescription(
      "You don't have permission to download this file.",
    );
  }
});

it('shows the lock only for denied downloads in the dark file header', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(Response.json({ records: [] }));
  render(
    <MantineProvider env="test">
      <DownloadPresignedURL
        file={{ file_id: 'dg.MMRF/restricted' }}
        label="Download"
        onDarkHeader
      />
      {button('row')}
    </MantineProvider>,
  );
  const header = screen.getByRole('button', { name: 'Download' });
  expect(header.querySelector('svg')).toBeNull();
  await screen.findAllByRole('group', { name: /don't have permission/ });
  expect(header).toBeDisabled();
  expect(header.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  expect(
    screen.getByRole('button', { name: 'row' }).querySelector('svg'),
  ).toBeNull();
});

it('drops the old link on navigation and distinguishes a failed check from a denial', async () => {
  jest
    .spyOn(global, 'fetch')
    .mockResolvedValueOnce(
      Response.json({
        records: [
          {
            did: 'dg.MMRF/first',
            urls: ['s3://bucket/file'],
            authz: ['/programs/admin'],
          },
        ],
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const view = (id: string) => (
    <MantineProvider env="test">{button(id)}</MantineProvider>
  );
  const { rerender } = render(view('first'));
  await screen.findByRole('link');
  rerender(view('second'));
  expect(screen.queryByRole('link')).toBeNull();
  await screen.findByRole('group', { name: /Could not check/ });
  const control = screen.getByRole('button', { name: 'second' });
  expect(control).toBeDisabled();
  expect(control).toHaveAccessibleDescription(/Could not check/);
});

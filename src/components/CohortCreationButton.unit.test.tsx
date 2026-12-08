import React from 'react';
import { render } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import userEvent from '@testing-library/user-event';
import CohortCreationButton from './CohortCreationButton';
import { openSaveCohortModal } from '@/features/cases/CasesCohortButton/CasesCohortButton';
import { useLazyGetCohortCentricQuery } from '@/core';

jest.mock('@/features/cases/CasesCohortButton/CasesCohortButton', () => ({
  openSaveCohortModal: jest.fn(),
}));

const mockGetCaseIds = jest.fn();

jest.mock('@/core', () => ({
  ...jest.requireActual('@/core'),
  useLazyGetCohortCentricQuery: jest.fn(),
}));

const renderWithMantine = (ui: React.ReactElement) =>
  render(<MantineProvider>{ui}</MantineProvider>);

describe('<CohortCreationButton />', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .mocked(useLazyGetCohortCentricQuery)
      .mockReturnValue([
        mockGetCaseIds,
        { data: undefined, isFetching: false, isSuccess: false, isError: false },
      ] as unknown as ReturnType<typeof useLazyGetCohortCentricQuery>);
  });

  it('saves exactly the given case ids without querying', async () => {
    const { getByTestId } = renderWithMantine(
      <CohortCreationButton
        numCases={2}
        label="2"
        caseIds={['case-a', 'case-b']}
      />,
    );

    await userEvent.click(getByTestId('button-save-filtered-cohort'));

    expect(openSaveCohortModal).toHaveBeenCalledWith(['case-a', 'case-b']);
    expect(mockGetCaseIds).not.toHaveBeenCalled();
  });

  it('queries case ids from filters when no case ids are given', async () => {
    const { getByTestId } = renderWithMantine(
      <CohortCreationButton
        numCases={2}
        label="2"
        caseFilter={{ mode: 'and', root: {} }}
        filter={{ mode: 'and', root: {} }}
      />,
    );

    await userEvent.click(getByTestId('button-save-filtered-cohort'));

    expect(mockGetCaseIds).toHaveBeenCalledTimes(1);
    expect(openSaveCohortModal).not.toHaveBeenCalled();
  });
});

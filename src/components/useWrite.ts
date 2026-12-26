import { useCallback } from 'react';
import { useToast } from './toast';

/**
 * For optimistic writes: the UI moves on at once (Firestore shows the local
 * change immediately) and reports the server's verdict when it arrives.
 */
export function useWrite() {
  const toast = useToast();
  return useCallback(
    (write: Promise<unknown>, success: string) => {
      write.then(
        () => toast(success),
        (error: unknown) => {
          console.error(error);
          toast('The change was rejected and has been rolled back.', 'error');
        },
      );
    },
    [toast],
  );
}

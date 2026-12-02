import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi, type UpdateProfileRequest } from './users.api';

export const usersKeys = {
  all: ['users'] as const,
  me: () => [...usersKeys.all, 'me'] as const,
  public: (userId: string) => [...usersKeys.all, 'public', userId] as const,
};

export function usePublicProfile(userId: string) {
  return useQuery({
    queryKey: usersKeys.public(userId),
    queryFn: () => usersApi.getPublicProfile(userId),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateProfileRequest) => usersApi.updateMe(body),
    onSuccess: (user) => {
      queryClient.setQueryData(usersKeys.me(), user);
      queryClient.invalidateQueries({ queryKey: usersKeys.public(user.id) });
    },
  });
}

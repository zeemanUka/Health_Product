import { buildClerkProps, getAuth } from "@clerk/nextjs/server";
import type {
  GetServerSideProps,
  GetServerSidePropsContext,
  GetServerSidePropsResult,
} from "next";


type PageProps = Record<string, unknown>;
type PageLoader<Props extends PageProps> = (
  context: GetServerSidePropsContext,
) => Promise<GetServerSidePropsResult<Props>> | GetServerSidePropsResult<Props>;


function mergeClerkProps<Props extends PageProps>(
  context: GetServerSidePropsContext,
  result: GetServerSidePropsResult<Props>,
): GetServerSidePropsResult<Props> {
  if (!("props" in result)) {
    return result;
  }

  return {
    props: {
      ...result.props,
      ...buildClerkProps(context.req),
    } as Props,
  };
}


export function withClerkPublicProps<Props extends PageProps = PageProps>(
  loader?: PageLoader<Props>,
): GetServerSideProps<Props> {
  return async (context) => {
    const result = loader ? await loader(context) : { props: {} as Props };
    return mergeClerkProps(context, result);
  };
}


export function withProtectedPage<Props extends PageProps = PageProps>(
  loader?: PageLoader<Props>,
): GetServerSideProps<Props> {
  return async (context) => {
    const auth = getAuth(context.req);

    if (!auth.userId) {
      const redirectUrl = encodeURIComponent(context.resolvedUrl || "/app");
      return {
        redirect: {
          destination: `/sign-in?redirect_url=${redirectUrl}`,
          permanent: false,
        },
      };
    }

    const result = loader ? await loader(context) : { props: {} as Props };
    return mergeClerkProps(context, result);
  };
}
